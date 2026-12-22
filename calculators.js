/* Research planning estimates. All arithmetic uses raw counts and SI units. */
(function(root) {
  'use strict';
  const E=1.69,A=406.4,B=410.7,alpha=.34,beta=.28;
  const positive=(...n)=>{if(n.some(x=>!Number.isFinite(x)||x<=0))throw Error('Enter finite positive values.');};
  const fraction=n=>{positive(n);if(n>1)throw Error('Efficiency must be between 0 and 100%.');};
  const nonnegative=(...n)=>{if(n.some(x=>!Number.isFinite(x)||x<0))throw Error('Enter finite non-negative values.');};
  const integer=(...n)=>{positive(...n);if(n.some(x=>!Number.isSafeInteger(x)))throw Error('Enter whole numbers.');};
  const api={
    training(N,D,tflops,gpus,eff,rate=0){
      positive(N,D,tflops);integer(gpus);fraction(eff);nonnegative(rate);
      const C=6*N*D, throughput=tflops*1e12*gpus*eff, hours=C/throughput/3600;
      return {C,throughput,hours,gpuHours:hours*gpus,cost:hours*gpus*rate,tokensPerSecond:D/(hours*3600)};
    },
    budget(N,tflops,gpus,eff,hours){
      positive(N,tflops,hours);integer(gpus);fraction(eff);
      const C=tflops*1e12*gpus*eff*hours*3600;
      return {C,D:C/(6*N),ratio:C/(6*N*N),ruleN:Math.sqrt(C/120)};
    },
    loss(N,D){
      positive(N,D);
      const model=A/N**alpha,data=B/D**beta,loss=E+model+data,floor=E+model;
      return {loss,floor,model,data,reducible:data,percent:100*data/loss,perplexity:Math.exp(loss)};
    },
    compare(N,D,N2,D2){
      const a=api.loss(N,D),b=api.loss(N2,D2);
      return {before:a.loss,after:b.loss,reduction:a.loss-b.loss,percent:100*(a.loss-b.loss)/a.loss,computeRatio:N2*D2/(N*D)};
    },
    optimal(C){
      positive(C);
      const N=(alpha*A/(beta*B)*(C/6)**beta)**(1/(alpha+beta)),D=C/(6*N);
      const ruleN=Math.sqrt(C/120),ruleD=20*ruleN;
      return {N,D,ratio:D/N,loss:api.loss(N,D).loss,ruleN,ruleD,ruleLoss:api.loss(ruleN,ruleD).loss};
    },
    memory(N,bits,layers,heads,dim,context,batch,kvBits){
      positive(N,bits,kvBits);integer(layers,heads,dim,context,batch);
      const weights=N*bits/8,kv=2*layers*heads*dim*context*batch*kvBits/8;
      return {weights,kv,total:weights+kv};
    },
    decode(N,bits,bw,tflops){
      positive(N,bits,bw,tflops);
      const memory=bw*1e9/(N*bits/8),compute=tflops*1e12/(2*N);
      return {memory,compute,ceiling:Math.min(memory,compute)};
    },
    lora(rank,inputs,outputs,matrices,base){
      integer(rank,inputs,outputs,matrices,base);
      if(rank>Math.min(inputs,outputs))throw Error('Rank cannot exceed either matrix dimension.');
      const params=rank*(inputs+outputs)*matrices;
      return {params,percent:100*params/base,fp16:params*2};
    },
    dataset(examples,tokens,epochs,batch,seq){
      integer(examples,tokens,epochs,batch,seq);
      const unique=examples*tokens,total=unique*epochs,stepTokens=batch*seq;
      return {unique,total,stepTokens,steps:Math.ceil(total/stepTokens)};
    },
    evalSize(n,accuracy){
      integer(n);nonnegative(accuracy);if(accuracy>1)throw Error('Accuracy must be from 0 to 100%.');
      // Wilson score interval, z=1.96 (approximate 95%).
      const z=1.96,d=1+z*z/n,center=(accuracy+z*z/(2*n))/d;
      const half=z*Math.sqrt(accuracy*(1-accuracy)/n+z*z/(4*n*n))/d;
      return {lower:Math.max(0,center-half)*100,upper:Math.min(1,center+half)*100,width:2*half*100};
    }
  };
  if(typeof module==='object' && module.exports){module.exports=api;return;}
  root.AtlasCalculators=api;
  const f=(n,d=3)=>{if(!Number.isFinite(n))return 'Outside numerical range';if(n!==0&&(Math.abs(n)<.001||Math.abs(n)>=1e15))return n.toExponential(3);return new Intl.NumberFormat('en',{maximumFractionDigits:d}).format(n);};
  const count=n=>n>=1e12?f(n/1e12)+'T':n>=1e9?f(n/1e9)+'B':n>=1e6?f(n/1e6)+'M':f(n);
  const bytes=n=>f(n/2**30)+' GiB';
  const fields=(...items)=>items;
  const num=(name,label,value,scale=1)=>({name,label,value,scale});
  const n=(name,value=.3)=>num(name,'Parameters (billions)',value,1e9);
  const d=(name,value=6)=>num(name,'Training tokens (billions)',value,1e9);
  const hardware=[num('gpu','Peak dense TFLOP/s per GPU',65),num('gpus','GPU count',2),num('eff','Effective utilization (%)',35,.01)];
  const configs=[
    {id:'training',title:'Training time & cost',desc:'Estimate dense pretraining compute, wall time and GPU rental cost.',formula:'C ≈ 6ND · time = C / effective FLOP/s',fields:fields(n('n'),d('d'),...hardware,num('rate','Price per GPU-hour ($)',.5)),outputs:r=>[['Total training FLOPs',f(r.C)],['Wall time',f(r.hours)+' h'],['GPU-hours',f(r.gpuHours)],['Estimated compute cost','$'+f(r.cost,2)],['Training throughput',f(r.tokensPerSecond)+' tokens/s']],note:'Use peak dense throughput at the actual precision, not sparse marketing throughput. Efficiency includes communication and other overhead; excludes separate evaluation and checkpoint costs.'},
    {id:'budget',title:'Reverse compute budget',desc:'Find the token budget for a model within a fixed GPU allocation.',formula:'D ≈ (GPU × FLOP/s × utilization × seconds) / 6N',fields:fields(n('n'),...hardware,num('hours','Available wall-clock hours',30)),outputs:r=>[['Available FLOPs',f(r.C)],['Training tokens',count(r.D)],['Tokens per parameter',f(r.ratio)],['Model size at 20 tokens/parameter',count(r.ruleN)]],note:'The 20:1 heuristic is a rough baseline, not an architecture-independent optimum.'},
    {id:'loss',title:'Chinchilla loss & reduction ceiling',desc:'Estimate loss and how much the fitted data term could still fall at fixed model size.',formula:'L = 1.69 + 406.4/N^0.34 + 410.7/D^0.28',fields:fields(n('n',1),d('d',20)),outputs:r=>[['Predicted loss',f(r.loss)+' nats'],['Infinite-data fitted limit',f(r.floor)+' nats'],['Maximum fitted reduction',f(r.reducible)+' nats'],['Relative reduction',f(r.percent)+'%'],['Predicted perplexity',f(r.perplexity)]],note:'This is the asymptote of Hoffmann et al.’s 2022 fitted equation, not a universal lower bound. Dataset, tokenizer and architecture changes invalidate direct comparisons; small models are extrapolations.',source:true},
    {id:'compare',title:'Scaling experiment comparison',desc:'Compare two proposed runs, including half the parameters and twice the tokens.',formula:'ΔL = L(N₁,D₁) − L(N₂,D₂) · C₂/C₁ = N₂D₂/N₁D₁',fields:fields(num('n','Baseline parameters (B)',4,1e9),num('d','Baseline tokens (B)',80,1e9),num('n2','Alternative parameters (B)',2,1e9),num('d2','Alternative tokens (B)',160,1e9)),outputs:r=>[['Baseline loss',f(r.before)+' nats'],['Alternative loss',f(r.after)+' nats'],['Loss reduction (signed)',f(r.reduction)+' nats'],['Relative improvement',f(r.percent)+'%'],['Compute ratio',f(r.computeRatio)+'×']],note:'Negative improvement means worse predicted loss. These are fitted predictions, not benchmark scores.',source:true},
    {id:'optimal',title:'Compute-optimal allocation',desc:'Compare the analytic optimum of Chinchilla’s fitted loss with the 20:1 heuristic.',formula:'N* = [αA/(βB) · (C/6)^β]^(1/(α+β)) · D* = C/(6N*)',fields:fields(num('c','Budget (FLOPs)',1e20)),outputs:r=>[['Fitted optimal parameters',count(r.N)],['Fitted optimal tokens',count(r.D)],['Fitted tokens/parameter',f(r.ratio)],['Fitted predicted loss',f(r.loss)+' nats'],['20:1 heuristic parameters / tokens',count(r.ruleN)+' / '+count(r.ruleD)],['Heuristic predicted loss',f(r.ruleLoss)+' nats']],note:'Continuous analytic optimization of the rounded paper coefficients; not the exact isoFLOP empirical fit. No inference-cost constraint.',source:true},
    {id:'memory',title:'Weight & KV-cache memory',desc:'Estimate inference memory for dense weights and decoder KV state, including GQA.',formula:'Weights = N × bits/8 · KV = 2 × layers × KV heads × head dim × context × batch × bytes',fields:fields(n('n',7),num('bits','Weight bits',4),num('layers','Decoder layers',32),num('heads','KV heads (not query heads)',8),num('dim','Head dimension',128),num('context','Context tokens per sequence',8192),num('batch','Concurrent sequences',1),num('kvbits','KV bits',16)),outputs:r=>[['Raw weights',bytes(r.weights)],['KV cache',bytes(r.kv)],['Combined floor',bytes(r.total)]],note:'Excludes quantization metadata, fragmentation, temporary activations, framework buffers and nonstandard cache layouts. Not a guaranteed VRAM fit.'},
    {id:'decode',title:'Inference throughput ceiling',desc:'Approximate single-stream dense decode speed using memory and compute rooflines.',formula:'tokens/s ≤ min(bandwidth / weight bytes, FLOP/s / 2N)',fields:fields(n('n',7),num('bits','Weight bits',4),num('bw','Memory bandwidth (GB/s)',300),num('tf','Effective compute (TFLOP/s)',30)),outputs:r=>[['Weight-bandwidth ceiling',f(r.memory)+' tok/s'],['Compute ceiling',f(r.compute)+' tok/s'],['Idealized limiting rate',f(r.ceiling)+' tok/s']],note:'Assumes every token streams the weights once. Excludes attention, KV reads, quantization overhead, prefill and interconnect effects.'},
    {id:'lora',title:'LoRA trainable parameters',desc:'Calculate adapter size for identical targeted linear matrices.',formula:'ΔN = rank × (input width + output width) × matrices',fields:fields(num('rank','LoRA rank',16),num('in','Input width',4096),num('out','Output width',4096),num('m','Number of target matrices',128),num('base','Base model parameters (B)',7,1e9)),outputs:r=>[['Trainable adapter parameters',count(r.params)],['Adapter share of base',f(r.percent)+'%'],['FP16 adapter weights',bytes(r.fp16)]],note:'Sum separate groups if matrices have different dimensions. Excludes gradients, optimizer states, activations and optional trainable biases.'},
    {id:'dataset',title:'Dataset & update count',desc:'Estimate training tokens and optimizer updates with ideal packing.',formula:'D = examples × mean tokens × epochs · updates ≈ ceil(D / global batch tokens)',fields:fields(num('examples','Training examples',10000),num('tokens','Mean tokens per example',512),num('epochs','Epochs',3),num('batch','Global sequences per optimizer step',32),num('seq','Packed sequence length',1024)),outputs:r=>[['Unique input tokens',count(r.unique)],['Total processed tokens',count(r.total)],['Tokens per optimizer step',count(r.stepTokens)],['Optimizer updates',f(r.steps,0)]],note:'Global batch includes accumulation and data-parallel workers. Padding, partial batches, masking, and packing policy change real totals.'},
    {id:'evalSize',title:'Benchmark accuracy uncertainty',desc:'Estimate a 95% Wilson confidence interval for a measured accuracy.',formula:'Wilson score interval · z = 1.96',fields:fields(num('n','Independent evaluation examples',500),num('a','Observed accuracy (%)',75,.01)),outputs:r=>[['Lower bound',f(r.lower)+'%'],['Upper bound',f(r.upper)+'%'],['Interval width',f(r.width)+' percentage points']],note:'Assumes independent binary outcomes from a representative sample. Not a paired comparison test; correlations, repeated prompts and dataset bias can invalidate coverage.'}
  ];
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  document.addEventListener('DOMContentLoaded',()=>{
    const host=document.getElementById('calculator-list'), menu=document.getElementById('calculator-menu');
    if(!host||!menu)return;
    menu.innerHTML=configs.map(c=>'<a href="#'+c.id+'">'+escape(c.title)+'</a>').join('');
    host.innerHTML=configs.map(c=>`<section class="calc-card" id="${c.id}"><header><h2>${escape(c.title)}</h2><p>${escape(c.desc)}</p><div class="calc-formula">${escape(c.formula)}</div></header><form><div class="calc-fields">${c.fields.map(field=>`<label>${escape(field.label)}<input type="number" name="${field.name}" value="${field.value}" step="any" required></label>`).join('')}</div><div class="calc-actions"><button type="reset">Reset inputs</button></div></form><div class="calc-results" aria-live="polite" aria-atomic="true"></div><p class="calc-note">${escape(c.note)}${c.source?' <a href="https://arxiv.org/abs/2203.15556">Hoffmann et al. (2022), Eq. 10 ↗</a>':''}</p></section>`).join('');
    configs.forEach(c=>{
      const card=document.getElementById(c.id),form=card.querySelector('form'),result=card.querySelector('.calc-results');
      function update(){
        try{
          const values=c.fields.map(field=>{const input=form.elements.namedItem(field.name);if(!input.value.trim()||!input.validity.valid)throw Error('Enter a valid value in every field.');return Number(input.value)*field.scale;});
          const r=api[c.id](...values);
          result.innerHTML=c.outputs(r).map(([k,v])=>'<div><span>'+escape(k)+'</span><strong>'+escape(v)+'</strong></div>').join('');
        }catch(error){result.innerHTML='<p class="calc-error">'+escape(error.message)+'</p>';}
      }
      form.addEventListener('input',update);form.addEventListener('submit',e=>{e.preventDefault();update();});form.addEventListener('reset',()=>setTimeout(update,0));update();
    });
    if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
  });
})(typeof window==='object'?window:globalThis);
