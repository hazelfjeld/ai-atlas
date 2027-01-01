"""Critical discovery, static SEO, direct profile and theme paths for AI Updates."""
import argparse
import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

p=argparse.ArgumentParser()
p.add_argument('--base', required=True)
p.add_argument('--output', default='deployment-validation/rebrand')
args=p.parse_args()
base=args.base.rstrip('/')+'/'
out=Path(args.output);out.mkdir(parents=True,exist_ok=True)
checks=[]


def check(name, condition):
    assert condition, name
    checks.append(name)
    print('PASS', name, flush=True)


def capture_mobile_frame_failure(page, box, out, route, width, theme, baseline, metrics, events):
    """Record the original failed frame, not a retried or settled measurement."""
    details = box.evaluate("""el => {
        const root = document.documentElement;
        const rect = el.getBoundingClientRect();
        const overflow = Array.from(document.querySelectorAll('body *')).map(node => {
            const r = node.getBoundingClientRect();
            return {tag:node.tagName,id:node.id,classes:node.getAttribute('class'),
                    left:r.left,right:r.right,width:r.width,scrollWidth:node.scrollWidth,
                    clientWidth:node.clientWidth,overflowX:getComputedStyle(node).overflowX};
        }).filter(r => r.width > 0 && (r.right > innerWidth + 1 || r.left < -1 ||
                    r.scrollWidth > r.clientWidth + 1))
          .sort((a,b) => Math.max(b.right-innerWidth,-b.left,b.scrollWidth-b.clientWidth) -
                         Math.max(a.right-innerWidth,-a.left,a.scrollWidth-a.clientWidth))
          .slice(0,30);
        return {viewport:innerWidth,rootWidth:root.clientWidth,rootScrollWidth:root.scrollWidth,
                bodyScrollWidth:document.body.scrollWidth,readyState:document.readyState,
                fontStatus:document.fonts.status,rootClasses:root.className,
                frame:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},
                researchStatus:document.getElementById('loading-status')?.textContent ?? null,
                themeScripts:Array.from(document.scripts).filter(s =>
                    s.src.split('?')[0].endsWith('/site-theme.js')).map(s =>
                    ({src:s.src,defer:s.defer,async:s.async})),
                themeResources:performance.getEntriesByType('resource').filter(e =>
                    e.name.split('?')[0].endsWith('/site-theme.js')).map(e =>
                    ({name:e.name,duration:e.duration,transferSize:e.transferSize,
                      responseStatus:e.responseStatus ?? null,decodedBodySize:e.decodedBodySize})),
                overflowCandidates:overflow};
    }""")
    record = {'route':route,'width':width,'theme':theme,'baseline':baseline,
              'originalMetrics':metrics,'diagnostic':details,'events':list(events)}
    stem = f'mobile-frame-failure-{route.replace("/", "-")}-{width}-{theme}'
    (out / (stem + '.json')).write_text(json.dumps(record,indent=2))
    print('MOBILE FRAME FAILURE',json.dumps(record),flush=True)
    page.screenshot(path=str(out / (stem + '.png')))


def has_visible_workspace_title(header, expected):
    """Read actual accessible DOM text on native pages; keep CSS first-paint
    checks for generated references that have no explicit title node."""
    return header.evaluate("""(el, expected) => {
        const real = el.querySelector(':scope > .site-mobile-chrome__title');
        const pseudo = getComputedStyle(el,'::before');
        if (real) {
            return real.textContent.trim() === expected &&
                getComputedStyle(real).display !== 'none' &&
                pseudo.display === 'none';
        }
        return pseudo.display !== 'none' && pseudo.content.includes(expected);
    }""", expected)


with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True)
    # A transport failure must not erase a saved appearance. Test the actual
    # root pages with only the external shared script deliberately blocked;
    # the regular hosted navigation assertions below remain unchanged.
    if 'raw.githack.com' not in base and 'rawcdn.githack.com' not in base:
        fallback_context = browser.new_context(color_scheme='light')
        fallback_context.route('**/site-theme.js', lambda route: route.abort())
        fallback_context.add_init_script("try { localStorage.setItem('atlas.theme', 'dark'); } catch (_) {}")
        fallback_page = fallback_context.new_page()
        fallback_page.set_viewport_size({'width':390,'height':844})
        for route in ('research.html', 'whats-new.html', 'games.html'):
            fallback_page.goto(base + route)
            check(route + ' saved dark theme survives shared-script failure',
                  fallback_page.evaluate("document.documentElement.dataset.theme === 'dark'"))
            check(route + ' failed script does not claim navigation enhancement',
                  not fallback_page.evaluate("document.documentElement.classList.contains('atlas-enhanced')"))
            drawer = fallback_page.locator('details.site-mobile-chrome__nav')
            check(route + ' failed-script native drawer remains unique', drawer.count() == 1)
            drawer.locator(':scope > summary').press('Enter')
            check(route + ' failed-script native drawer remains keyboard accessible',
                  drawer.evaluate('el => el.open'))
        fallback_context.close()
    static=browser.new_context(java_script_enabled=False)
    page=static.new_page()
    page.goto(base)
    check('discovery content is readable without JavaScript', page.locator('h1').inner_text()=='Discover' and page.locator('.discovery-card').count()==6)
    check('Discover exposes a crawlable, human-readable Discord invite without JavaScript',
          page.locator('#community a[href="https://discord.gg/mvRJjgdM4R"]').count() == 1
          and 'AI research' in page.locator('#community').inner_text())
    page.goto(base + 'research.html')
    check('Research offers reviewed source cards without JavaScript',
          page.locator('#scriptfree-research-catalog').is_visible()
          and page.locator('#scriptfree-research-catalog .site-static-fallback__stories article').count() == 3
          and not page.locator('#loading-status').is_visible())
    page.goto(base + 'about.html')
    check('About provides context and the same public Discord invitation without JavaScript',
          page.locator('a[href="https://discord.gg/mvRJjgdM4R"]').count() == 1
          and 'Discord' in page.locator('main').inner_text())
    page.goto(base + 'games.html')
    check('script-free Games shows the same native reference fallback as other site sections',
          page.locator('main .site-static-fallback').is_visible()
          and page.locator('main .site-static-fallback a[href="terms/index.html"]').count() == 1
          and page.locator('main .site-static-fallback a[href="technology/index.html"]').count() == 1
          and not page.locator('#load-status').is_visible()
          and not page.locator('.catalog-badge').is_visible())
    # The real script-free dropdown shares one anchor and wordmark layout
    # rather than inheriting the positioning or justification of each page.
    for width in (320, 390):
        page.set_viewport_size({'width':width,'height':844})
        for theme in ('light', 'dark'):
            page.emulate_media(color_scheme=theme)
            for route in ('index.html', 'whats-new.html', 'research.html', 'terms/index.html',
                          'technology/index.html', 'games.html', 'about.html', 'demo.html',
                          'catalog-review.html', 'hardware-review.html', 'playbooks.html', 'technologies.html',
                          'terms/MLD-0470-goodhart-s-law.html',
                          'technology/TECH-0303-tohoku-aisin-16-nm-stt-mram-edge-ai-soc.html'):
                page.goto(base + route)
                drawer = page.locator('details.site-mobile-chrome__nav')
                toggle = drawer.locator(':scope > summary')
                toggle.focus()
                toggle.press('Enter')
                menu = drawer.locator('.site-mobile-chrome__menu')
                metrics = menu.evaluate("""el => {
                    const m=el.getBoundingClientRect();
                    const t=el.parentElement.querySelector(':scope > summary').getBoundingClientRect();
                    const brand=el.querySelector('.site-mobile-chrome__brand');
                    const icon=brand.querySelector('svg').getBoundingClientRect();
                    const word=brand.querySelector('.site-chrome__name').getBoundingClientRect();
                    return {open:el.parentElement.open, dx:m.x-t.x, gap:m.y-t.bottom,
                            wordGap:word.left-icon.right, right:m.right, bottom:m.bottom,
                            overflow:document.documentElement.scrollWidth>innerWidth,
                            links:el.querySelectorAll('a[href]:not(.site-mobile-chrome__brand)').length,
                            calculators:[...el.querySelectorAll('a.calculator-mobile-link')].map(a=>a.getAttribute('href'))};
                }""")
                # Every page now ships exactly one native calculator destination.
                # Nested reference pages must use the correct relative URL.
                calculator_href = '../calculators.html' if '/' in route else 'calculators.html'
                check(f'{route} {width}px {theme} native calculator destination is unique and correct',
                      metrics['calculators'] == [calculator_href] and metrics['links'] == 16)
                check(f'{route} {width}px {theme} native dropdown and wordmark share toggle alignment',
                      drawer.count()==1 and metrics['open'] and menu.is_visible()
                      and abs(metrics['dx'])<=1 and abs(metrics['gap']-12)<=1
                      and abs(metrics['wordGap']-8)<=1 and metrics['right']<=width+1
                      and metrics['bottom']<=845 and not metrics['overflow'])
                if width==390 and theme=='dark' and route in ('index.html','whats-new.html','research.html','games.html'):
                    page.screenshot(path=str(out / f'native-dropdown-{route.replace("/", "-")}.png'))
                toggle.press('Space')
                check(f'{route} {width}px {theme} native dropdown closes by keyboard',
                      not drawer.evaluate('el=>el.open'))
    page.emulate_media(color_scheme='light')

    # Cross-page navigation must enter native Research before scripts run:
    # inspect real static links and navigate at mobile/desktop widths.
    for width in (390, 1280):
        page.set_viewport_size({'width':width,'height':900})
        for theme in ('light', 'dark'):
            page.emulate_media(color_scheme=theme)
            for source, prefix in (('whats-new.html', ''), ('playbooks.html', ''),
                                   ('research.html', ''), ('terms/index.html', '../'),
                                   ('technology/index.html', '../')):
                page.goto(base + source)
                menu = ('details.site-mobile-chrome__more' if width <= 650
                        else 'details.site-chrome__more')
                entry = page.locator(menu + ' a').filter(has_text='Research library')
                check(f'{source} {width}px {theme} script-free Research uses canonical route',
                      entry.count() == 1 and entry.get_attribute('href') == prefix + 'research.html')
                if theme == 'dark' and ((width == 390 and source == 'terms/index.html') or
                                        (width == 1280 and source == 'whats-new.html')):
                    if width <= 650:
                        page.locator('details.site-mobile-chrome__nav > summary').click()
                    more = page.locator(menu)
                    # The encyclopedia is itself the selected secondary page:
                    # its nested More disclosure already starts open without JS.
                    # Only open a closed disclosure; clicking an open one hides
                    # Research and makes the real link impossible to activate.
                    if not more.evaluate('(el) => el.open'):
                        more.locator('> summary').click()
                    check(f'{source} {width}px dark has an open and usable Research menu',
                          more.evaluate('(el) => el.open') and entry.is_visible())
                    page.screenshot(path=str(out / f'canonical-research-before-{width}.png'))
                    entry.click()
                    check(f'{source} {width}px dark script-free Research actually opens',
                          page.url.split('#')[0].endswith('/research.html')
                          and page.locator('#scriptfree-research-catalog').is_visible())
                    page.screenshot(path=str(out / f'canonical-research-after-{width}.png'))
    page.emulate_media(color_scheme='light')
    page.goto(base)

    # All native page families must use the same readable OS-dark palette even
    # without site-theme.js. Previously dark cards met light backgrounds and
    # dark text on Research/Playbooks/Technology, making content low contrast.
    # Exercise real CSS computed styles across routes, widths and both schemes.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({'width':width,'height':844 if width<=650 else 900})
        for scheme in ('light', 'dark'):
            page.emulate_media(color_scheme=scheme)
            for route in ('whats-new.html', 'research.html', 'technologies.html',
                          'playbooks.html', 'games.html',
                          'technology/TECH-0216-pytorch.html'):
                page.goto(base + route)
                palette = page.evaluate("""() => {
                    const root=document.documentElement;
                    const style=getComputedStyle(root);
                    const get=(name)=>style.getPropertyValue(name).trim().toLowerCase();
                    return {hasChrome:!!document.querySelector('.site-chrome'),
                        hasExplicitTheme:root.hasAttribute('data-theme'),
                        bg:get('--bg'),surface:get('--surface'),
                        ink:get('--ink'),scheme:style.colorScheme};
                }""")
                dark = scheme == 'dark'
                check(f'{route} {width}px script-free {scheme} uses coherent native palette',
                      palette['hasChrome'] and not palette['hasExplicitTheme']
                      and ((palette['bg']=='#18211e'
                            and palette['surface']=='#222d27'
                            and palette['ink']=='#f6f6f2'
                            and palette['scheme']=='dark') if dark
                           else (palette['bg']!='#18211e'
                                 and palette['ink']!='#f6f6f2')))
                if width==390 and scheme=='dark' and route in ('research.html','playbooks.html'):
                    page.screenshot(path=str(out / f'scriptfree-os-dark-{route}-390.png'))
    page.emulate_media(color_scheme='light')

    # Discover ships real article cards in HTML; pending catalog status must
    # never cause a visible first-paint shift or mislead script-free readers.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({'width':width,'height':844 if width<=650 else 900})
        for theme in ('light','dark'):
            page.emulate_media(color_scheme=theme)
            page.goto(base)
            check(f'Discover {width}px {theme} static first paint has no loading layout shift',
                  page.locator('#catalog-loading').count()==1
                  and not page.locator('#catalog-loading').is_visible()
                  and page.locator('.discover-heading h1').is_visible()
                  and page.locator('.discovery-card').count()==6)
            community_box = page.locator('#community').bounding_box()
            invite_box = page.locator('#community a').bounding_box()
            topic_box = page.locator('.discovery-topics').bounding_box()
            check(f'Discord community link visible above Discover topics at {width}px {theme}',
                  community_box is not None and invite_box is not None and topic_box is not None
                  and community_box['y'] < topic_box['y']
                  and invite_box['y'] + invite_box['height'] <= (844 if width <= 650 else 900)
                  and page.locator('#community a').get_attribute('href') == 'https://discord.gg/mvRJjgdM4R')
            if width==390 and theme=='dark':
                page.screenshot(path=str(out/'discover-firstpaint-nojs-390-dark.png'))
    page.emulate_media(color_scheme='light')
    page.set_viewport_size({'width':1280,'height':900})
    initial_nav=page.locator('#navigation a.nav-link').evaluate_all(
        "(els)=>els.map(a=>[a.getAttribute('href'),a.textContent.replace(/\\s+/g,' ').trim()])")
    check('all 15 sidebar destinations are present at first paint',
          len(initial_nav)==15
          and sum(href=='playbooks.html' for href, _ in initial_nav)==1
          and sum(href=='about.html' for href, _ in initial_nav)==1
          and len(set(href for href, _ in initial_nav))==15)
    check('dictionary, technology and Games links use workspace routes before hydration',
          page.locator('#navigation a[data-view="dictionary"]').get_attribute('href')=='#/dictionary'
          and page.locator('#navigation a[data-view="technologies"]').get_attribute('href')=='#/technologies'
          and page.locator('#navigation a[data-view="games"]').get_attribute('href')=='#/games')

    check('canonical points to the primary domain', page.locator('link[rel=canonical]').get_attribute('href')=='https://aiupdates.app/')
    page.get_by_role('link',name='Read PyTorch',exact=True).click()
    check('technology profile works without JavaScript', page.locator('h1').inner_text()=='PyTorch' and page.get_by_role('heading',name='Tradeoffs & cautions',exact=True).is_visible())
    check('profile uses shared accessible navigation without JavaScript',
          page.locator('.site-chrome__links a').count() == 7
          and page.locator('.site-chrome__links a[aria-current]').count() == 1
          and page.locator('.site-chrome__links a[aria-current="location"]').count() == 1
          and page.locator('.site-chrome__links a[aria-current="location"]').inner_text() == 'Technology profiles'
          and page.locator('.breadcrumb-links [aria-current="page"]').count() == 1
          and page.locator('.breadcrumb-links [aria-current="page"]').inner_text() == 'PyTorch')
    # Wait for the actual destination and its fully parsed directory. A bare
    # locator count immediately after a click can run on the previous document
    # during a slow production navigation; never accept an incomplete grid.
    page.locator('.breadcrumb-links').get_by_role('link',name='Technologies',exact=True).click()
    page.wait_for_url('**/technology/index.html')
    expected_profiles=json.loads((Path(__file__).resolve().parents[1]/'publication.json').read_text())['published_counts']['technologies']
    page.wait_for_function(
        """expected => document.querySelectorAll('.reference-grid a').length === expected""",
        arg=expected_profiles, timeout=45000)
    check('technology directory exposes every checksummed crawlable profile',
          expected_profiles>=300
          and page.locator('.reference-grid a').count()==expected_profiles)
    # Compare all real native and Discover secondary rows, including the
    # count-bearing Safety and Research links, without scripts.
    for width in (651, 768, 1280):
        page.set_viewport_size({'width':width,'height':900})
        for theme in ('light','dark'):
            page.emulate_media(color_scheme=theme)
            samples=[]
            for route, disclosure, link in (
                ('index.html','#navigation > details.nav-more','a[data-view="compare"]'),
                ('research.html','nav.site-chrome > details.site-chrome__more','a[href$="#/compare"]'),
                ('whats-new.html','nav.site-chrome > details.site-chrome__more','a[href$="#/compare"]'),
                ('terms/index.html','nav.site-chrome > details.site-chrome__more','a[href$="#/compare"]')):
                page.goto(base+route)
                more=page.locator(disclosure)
                if more.get_attribute('open') is None:
                    more.locator(':scope > summary').click()
                row=more.locator(link)
                check(f'{width}px {theme} {route} has exactly one Compare tools link', row.count()==1)
                if route == 'index.html':
                    counts=more.locator('.nav-count')
                    check(f'{width}px {theme} secondary Discover counts remain visible',
                          counts.count()==3 and all(counts.nth(i).is_visible() for i in range(3)))
                samples.append(more.locator('a').evaluate_all("""rows=>rows.map((a,i)=>{
                    const s=getComputedStyle(a),label=a.querySelector('span:not(.nav-count)')||a;
                    const range=document.createRange(); range.selectNodeContents(label);
                    return {label:label.textContent.trim(),height:a.getBoundingClientRect().height,
                        padding:s.padding,font:s.fontSize,weight:s.fontWeight,line:s.lineHeight,
                        radius:s.borderRadius,justify:s.justifyContent,
                        inset:Math.round(range.getClientRects()[0].left-a.getBoundingClientRect().left),
                        overflow:a.scrollWidth>a.clientWidth,
                        precedingGap:i?Math.round(a.getBoundingClientRect().top-rows[i-1].getBoundingClientRect().bottom):null,
                        groupLine:i===5?getComputedStyle(a,'::after').borderTopWidth:null};
                })"""))
            check(f'{width}px {theme} secondary desktop row geometry matches across four page families',
                  all(m==samples[0] for m in samples) and len(samples[0])==8
                  and all(r['height']>=44 and not r['overflow'] and r['justify']=='flex-start'
                          for r in samples[0]))
            check(f'{width}px {theme} secondary workspace and resource grouping has one shared visible boundary',
                  [r['precedingGap'] for r in samples[0]]==[None,4,4,4,4,24,4,4]
                  and samples[0][5]['groupLine']=='1px')
    page.emulate_media(color_scheme='light')

    # Research is a secondary Discover route: the parent remains a live link,
    # but only the Research destination should be announced as current.
    page.set_viewport_size({'width':768,'height':900})
    page.goto(base+'research.html')
    check('Research uses a single Discover-style article heading, without a stale legacy masthead',
          page.locator('main > header').count() == 0
          and page.locator('main > section.hero#main .discover-heading h1').count() == 1
          and page.locator('main > section.hero#main').get_attribute('tabindex') == '-1')
    check('Research uses the same separate navigation and article landmarks as the daily archive',
          page.locator('.shell > nav.site-chrome.research-site-chrome').count() == 1
          and page.locator('.shell > main > section.hero#main').count() == 1
          and page.locator('main nav.site-chrome').count() == 0)
    check('Research section label is present without JavaScript',
          page.locator('.research-mobile-topbar').get_attribute('data-page-label')=='Research library'
          and has_visible_workspace_title(page.locator('.research-mobile-topbar'), 'Research library'))
    check('Research has one current native section per navigation landmark without JavaScript',
          page.locator('.site-chrome__links a').count()==7
          and page.locator('.site-chrome__links a[aria-current]').count()==0
          and page.locator('.site-chrome__more[open] a[aria-current="location"]').count()==1
          and page.locator('.site-chrome__more[open] a[aria-current="location"]').inner_text()=='Research library'
          and page.locator('.research-menu-panel > a[aria-current]').count()==0
          and page.locator('.research-menu-panel .site-mobile-chrome__more[open] a[aria-current="location"]').count()==1
          and page.locator('.research-menu-panel .site-mobile-chrome__more[open] a[aria-current="location"]').inner_text()=='Research library')

    # The standalone native drawer must expose the same *real*, clickable
    # wordmark as Discover even before hydration or with scripts disabled.
    # A CSS ::after fallback looks branded but is not a navigable home link.
    for width in (320, 390):
        page.set_viewport_size({'width': width, 'height': 844})
        for route in ('about.html', 'whats-new.html', 'playbooks.html', 'research.html',
                      'terms/index.html', 'technology/index.html',
                      'terms/MLD-0001-a-b-test.html', 'terms/MLD-0002-ablation-study.html',
                      'technology/TECH-0216-pytorch.html'):
            page.goto(base + route)
            page.locator('details.site-mobile-chrome__nav > summary').click()
            # With JS off, never paint a modal-style drawer while the rest
            # of the page remains keyboard-focusable. Use the native dropdown.
            fallback = page.locator('details.site-mobile-chrome__nav .site-mobile-chrome__menu').evaluate("""el => ({
                position:getComputedStyle(el).position,
                overflow:getComputedStyle(document.body).overflow,
                enhanced:document.documentElement.classList.contains('atlas-enhanced')
            })""")
            check(f'{route} {width}px no-JS menu is visibly nonmodal',
                  fallback['position']=='absolute' and fallback['overflow']!='hidden'
                  and not fallback['enhanced'])
            brand = page.locator('details.site-mobile-chrome__nav .site-mobile-chrome__brand')
            check(f'{route} {width}px no-JS drawer has one clickable Discover wordmark',
                  brand.count() == 1 and brand.is_visible()
                  and brand.get_attribute('href') ==
                      ('../index.html#/overview' if '/' in route else 'index.html#/overview')
                  and brand.locator('svg').count() == 1
                  and page.locator('details.site-mobile-chrome__nav nav > a').count() == 8
                  and page.locator('details.site-mobile-chrome__nav .site-mobile-chrome__more').count() == 1
                  and page.locator('details.site-mobile-chrome__nav .site-mobile-chrome__more-links > a').count() == 8)
            if width == 390 and route in ('about.html', 'terms/index.html'):
                page.screenshot(path=str(out / f'no-script-wordmark-{route.replace("/", "-")}.png'))
            brand.click()
            check(f'{route} {width}px logo opens Discover without scripts',
                  page.url.endswith('index.html#/overview')
                  and page.locator('main h1').first.inner_text() == 'Discover')

    # These desktop workspace labels were previously the generic "AI Updates"
    # until hydration; compare first paint with JavaScript disabled at 768px.
    page.set_viewport_size({'width': 768, 'height': 900})
    for route, expected in (
        ('about.html', 'About'),
        ('research.html', 'Research library'),
        ('catalog-review.html', 'Catalog review'),
        ('hardware-review.html', 'Hardware evidence'),
        ('games.html', 'Games'),
        ('technologies.html', 'Technology profiles'),
        ('playbooks.html', 'Playbooks'),
        ('whats-new.html', 'What’s New Today'),
    ):
        page.goto(base + route)
        header = page.locator('.site-mobile-chrome')
        check(f'{route} no-JS desktop title matches shared navigation',
              header.get_attribute('data-page-label') == expected
              and has_visible_workspace_title(header, expected)
              and page.locator('.site-chrome__links a').count() == 7)

    # Guided demo and evidence review now share Discover's navigation-as-sibling
    # structure, including with JavaScript disabled. Check the actual reading
    # landmark, mobile overflow and first paint in both native themes.
    # Include the narrow desktop-rail boundary where two intrinsic-width
    # tour columns overflow even if phone and wide-desktop checks pass.
    for width in (320, 390, 651, 700, 768, 900, 901, 1280):
        page.set_viewport_size({'width': width, 'height': 844 if width <= 650 else 900})
        for theme in ('light', 'dark'):
            page.emulate_media(color_scheme=theme)
            for route in ('demo.html', 'hardware-review.html'):
                page.goto(base + route)
                layout = page.evaluate("""() => {
                    const mobile = document.querySelector('body > .site-mobile-chrome');
                    const rail = document.querySelector('body > .site-chrome');
                    const main = document.querySelector('body > main');
                    const hero = main?.querySelector(':scope > header#main[tabindex="-1"]');
                    return {landmarks:!!(mobile && rail && main && hero &&
                        !main.contains(mobile) && !main.contains(rail) &&
                        (rail.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING)),
                        overflow:document.documentElement.scrollWidth > innerWidth + 1,
                        navCount:document.querySelectorAll('nav.site-chrome').length};
                }""")
                check(f'{route} {width}px {theme} shares sibling navigation and readable article',
                      layout['landmarks'] and not layout['overflow'] and layout['navCount'] == 1)
                if route == 'demo.html':
                    grids = page.evaluate("""() => [...document.querySelectorAll('main .grid')].map(grid => {
                        const cards = [...grid.querySelectorAll(':scope > article')];
                        const box = grid.getBoundingClientRect();
                        return {columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,
                            fits:grid.scrollWidth <= grid.clientWidth + 1 &&
                                cards.every(card => card.getBoundingClientRect().right <= box.right + 1 &&
                                    card.scrollWidth <= card.clientWidth + 1)};
                    })""")
                    check(f'guided demo {width}px {theme} script-free cards fit the available reading column',
                          len(grids) == 2 and all(g['fits'] and g['columns'] == (1 if width <= 900 else 2)
                                                  for g in grids))
                    if width == 768 and theme == 'light':
                        page.locator('#quick-tour').scroll_into_view_if_needed()
                        page.screenshot(path=str(out / 'guided-demo-tablet-card-fit.png'))
                if width == 390 and theme == 'dark':
                    page.screenshot(path=str(out / f'editorial-sibling-nav-{route}-390-dark.png'))
    page.emulate_media(color_scheme='light')

    # Editorial subpages belong to the daily section without inheriting the
    # daily archive's workspace title. This is a single shared header mapping.
    for route in ('catalog-review.html', 'hardware-review.html'):
        page.goto(base + route)
        check(f'{route} retains the canonical selected parent section',
              page.locator('.site-chrome__links a[aria-current="location"]').count() == 1
              and page.locator('.site-chrome__links a[aria-current="location"]').text_content() == 'What’s New Today')

    # Directory and detail headers now expose real names from the shared build-time
    # generator. The article title can differ from its active parent destination.
    # Assert both the visible title and the selected canonical parent link.
    for width in (768, 1280):
        page.set_viewport_size({'width': width, 'height': 900})
        for theme in ('light', 'dark'):
            page.emulate_media(color_scheme=theme)
            for route, title, active_label in (
                ('terms/index.html', 'Concept encyclopedia', 'Concept dictionary'),
                ('terms/MLD-0002-ablation-study.html', 'Ablation study', 'Concept dictionary'),
                ('technology/index.html', 'Technology profiles', 'Technology profiles'),
                ('technology/TECH-0216-pytorch.html', 'PyTorch', 'Technology profiles'),
            ):
                page.goto(base + route)
                # Directories and both kinds of generated detail profiles now
                # share the same script-free sibling navigation landmarks.
                header = page.locator('body > .site-mobile-chrome')
                is_detail = not route.endswith('/index.html')
                # Both native directories and detail pages select their parent
                # hash workspace, never the native article/directory itself.
                active = page.locator('body > .site-chrome .site-chrome__links a[aria-current="location"]')
                parent_href = '../index.html#/' + ('dictionary' if route.startswith('terms/') else 'technologies')
                mobile_active = header.locator('.site-mobile-chrome__menu a[aria-current="location"]')
                check(f'{route} {width}px {theme} identifies exactly one canonical parent in both rails',
                      page.locator('body > .site-chrome a[aria-current]').count() == 1
                      and header.locator('.site-mobile-chrome__menu a[aria-current]').count() == 1
                      and active.count() == 1 and active.get_attribute('href') == parent_href
                      and mobile_active.count() == 1 and mobile_active.get_attribute('href') == parent_href
                      and mobile_active.text_content() == active_label)
                if route == 'terms/index.html':
                    mobile_active = header.locator('.site-mobile-chrome__menu a[aria-current="location"]')
                    desktop_more = page.locator('body > .site-chrome .site-chrome__more')
                    mobile_more = header.locator('.site-mobile-chrome__more')
                    check(f'{route} {width}px {theme} selects the dictionary parent exactly once in each rail',
                          page.locator('body > .site-chrome a[aria-current]').count() == 1
                          and header.locator('.site-mobile-chrome__menu a[aria-current]').count() == 1
                          and active.count() == 1
                          and active.get_attribute('href') == '../index.html#/dictionary'
                          and mobile_active.count() == 1
                          and mobile_active.text_content() == active_label
                          and mobile_active.get_attribute('href') == '../index.html#/dictionary'
                          and desktop_more.get_attribute('open') is None
                          and mobile_more.get_attribute('open') is None
                          and desktop_more.locator('a[href="../terms/index.html"]').count() == 1
                          and mobile_more.locator('a[href="../terms/index.html"]').count() == 1)
                if is_detail:
                    mobile_active = header.locator('.site-mobile-chrome__menu a[aria-current="location"]')
                    breadcrumb = page.locator('.breadcrumb-links [aria-current="page"]')
                    check(f'{route} {width}px {theme} distinguishes current article from both parent navigation links',
                          page.locator('body > .site-chrome a[aria-current]').count() == 1
                          and header.locator('.site-mobile-chrome__menu a[aria-current]').count() == 1
                          and mobile_active.count() == 1 and mobile_active.text_content() == active_label
                          and breadcrumb.count() == 1 and breadcrumb.inner_text() == title)
                check(f'{route} retains separate nav and main without JavaScript',
                      page.locator('main.term-shell > .site-chrome').count() == 0
                      and page.locator('main.term-shell > .site-mobile-chrome').count() == 0
                      and page.locator('body > main.term-shell > header.hero#main').count() == 1)
                real_title = header.locator(':scope > .site-mobile-chrome__title')
                label = header.evaluate("el => getComputedStyle(el, '::before').content")
                visible_title = (real_title.count() == 1 and real_title.is_visible()
                                 and real_title.inner_text() == title
                                 and header.evaluate("el => getComputedStyle(el, '::before').display === 'none'"))
                check(f'{route} {width}px {theme} keeps its visible title and single selected destination',
                      header.is_visible() and visible_title
                      and active.count() == 1 and active.inner_text() == active_label)
                if width == 1280 and theme == 'light' and route in (
                        'terms/MLD-0002-ablation-study.html',
                        'technology/TECH-0216-pytorch.html'):
                    page.screenshot(path=str(out / f'no-script-detail-label-{route.replace("/", "-")}.png'))
    page.emulate_media(color_scheme='light')


    # The Concept and Technology A-Z directories used separate inline title
    # styles and a different hero hierarchy from About/Discover. They now reuse
    # the same server-rendered .discover-heading component, even with JS off.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({'width': width, 'height': 844 if width <= 650 else 900})
        for theme in ('light', 'dark'):
            page.emulate_media(color_scheme=theme)
            page.goto(base + 'about.html')
            reference_style = page.locator('.hero .discover-heading h1').evaluate("""el => {
                const s = getComputedStyle(el);
                return [s.fontFamily, s.fontSize, s.fontWeight, s.lineHeight, s.letterSpacing];
            }""")
            for route in ('terms/index.html', 'technology/index.html'):
                page.goto(base + route)
                hero = page.locator('main.term-shell > header.hero#main')
                actual_style = hero.locator('.discover-heading h1').evaluate("""el => {
                    const s = getComputedStyle(el);
                    return [s.fontFamily, s.fontSize, s.fontWeight, s.lineHeight, s.letterSpacing];
                }""")
                check(f'{route} {width}px {theme} uses About and Discover headline component',
                      hero.count() == 1 and actual_style == reference_style
                      and page.locator('nav.site-chrome .site-chrome__links a').count() == 7
                      and page.locator('main.term-shell #main').count() == 1)
                if width == 390 and theme == 'dark':
                    page.screenshot(path=str(out / f'shared-heading-{route.replace("/", "-")}-390-dark.png'))

    # News and editorial-review pages previously put the native skip target on
    # their outer main wrapper. Match About/Research/Technology: the first
    # keyboard destination is the article heading, with scripts disabled.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({'width':width,'height':844 if width<=650 else 900})
        for theme in ('light','dark'):
            page.emulate_media(color_scheme=theme)
            for route in ('whats-new.html', 'catalog-review.html'):
                page.goto(base + route)
                check(f'{route} {width}px {theme} has a native heading skip destination',
                      page.locator('main > header#main[tabindex="-1"] h1').count()==1
                      and page.locator('main#main').count()==0
                      and page.locator('#main').count()==1
                      and page.locator('nav.site-chrome .site-chrome__links a').count()==7)
                page.locator('a.skip').focus()
                page.keyboard.press('Enter')
                check(f'{route} {width}px {theme} no-JS skip focuses editorial heading',
                      page.evaluate("""() => location.hash==='#main' &&
                          document.activeElement===document.querySelector('main > header#main')"""))
                page.keyboard.press('Tab')
                check(f'{route} {width}px {theme} next Tab bypasses primary navigation',
                      page.evaluate("""() => !document.activeElement.closest('.site-chrome,.site-mobile-chrome')"""))
                if width==390 and theme=='dark':
                    page.screenshot(path=str(out / f'native-skip-{route}-390-dark.png'))
    page.emulate_media(color_scheme='light')

    # Shared standalone rail is inside <main> on five existing workspaces.
    # Verify native skip focus at article content with scripts disabled.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({'width': width, 'height': 844 if width <= 650 else 900})
        for theme in ('light', 'dark'):
            page.emulate_media(color_scheme=theme)
            for route in ('about.html', 'research.html', 'playbooks.html',
                          'technologies.html', 'hardware-review.html'):
                page.goto(base + route)
                check(f'{route} {width}px {theme} native skip follows primary navigation',
                      page.evaluate("""() => {
                          const main = document.querySelector('main');
                          const target = document.querySelector('#main');
                          const rail = document.querySelector('nav.site-chrome');
                          return !!main && !!target && !!rail &&
                            main.contains(target) && !main.hasAttribute('id') &&
                            target.tabIndex === -1 && !!target.querySelector('h1') &&
                            !!(rail.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) &&
                            document.querySelectorAll('#main').length === 1 &&
                            document.documentElement.scrollWidth <= innerWidth;
                      }"""))
                page.locator('a.skip').focus()
                page.keyboard.press('Enter')
                check(f'{route} {width}px {theme} no-JS keyboard skip focuses article',
                      page.evaluate("""() => location.hash === '#main' &&
                          document.activeElement === document.querySelector('#main')"""))
                page.keyboard.press('Tab')
                check(f'{route} {width}px {theme} next Tab bypasses shared navigation',
                      page.evaluate("""() => !document.activeElement.closest('.site-chrome,.site-mobile-chrome')"""))
                if width == 390 and theme == 'dark' and route in ('about.html','research.html'):
                    page.screenshot(path=str(out / f'native-skip-{route}-390-dark.png'))

    # All concept pages now place #main on their actual hero, as native
    # technology profiles do. This context has JavaScript disabled, so skip
    # navigation cannot be repaired by client-side hydration.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({'width': width, 'height': 844 if width <= 650 else 900})
        for theme in ('light', 'dark'):
            page.emulate_media(color_scheme=theme)
            for route in ('terms/MLD-0001-a-b-test.html',
                          'terms/MLD-0010-action-space.html',
                          'terms/MLD-0002-ablation-study.html',
                          'terms/MLD-0691-machine-learning.html'):
                page.goto(base + route)
                check(f'{route} {width}px {theme} article skip target follows the shared rail',
                      page.locator('main.term-shell:not([id]) > header.hero#main[tabindex="-1"]').count() == 1
                      and page.locator('.site-chrome__links a').count() == 7)
                page.locator('a.skip').focus()
                page.keyboard.press('Enter')
                check(f'{route} {width}px {theme} no-JS skip focuses the article',
                      page.evaluate("""() => location.hash === '#main' &&
                          document.activeElement === document.querySelector('main.term-shell > header.hero#main')"""))
                page.keyboard.press('Tab')
                check(f'{route} {width}px {theme} next Tab bypasses shared navigation',
                      page.evaluate("""() => !document.activeElement.closest('.site-chrome,.site-mobile-chrome')"""))
                if width == 390 and theme == 'dark':
                    page.screenshot(path=str(out / f'native-concept-guide-{route.replace("/", "-")}-390-dark.png'))
    page.emulate_media(color_scheme='light')

    # Profile destinations must work natively, without a hydration script.
    for width in (390, 1280):
        page.set_viewport_size({'width':width, 'height':844 if width <= 650 else 900})
        for theme in ('light', 'dark'):
            page.emulate_media(color_scheme=theme)
            for route in ('technology/TECH-0001-adversarial-robustness-toolbox.html',
                          'technology/TECH-0216-pytorch.html'):
                page.goto(base + route)
                check(f'{route} {width}px {theme} native article target follows shared rail',
                      page.evaluate("""() => {
                          const main=document.querySelector('body > main.term-shell');
                          const target=main?.querySelector(':scope > header.hero');
                          const rail=document.querySelector('body > nav.site-chrome');
                          const mobile=document.querySelector('body > .site-mobile-chrome');
                          return !!main && !!target && !!rail && !!mobile &&
                            !main.hasAttribute('id') && !main.contains(rail) &&
                            document.querySelectorAll('main.term-shell').length===1 &&
                            document.querySelectorAll('nav.site-chrome').length===1 &&
                            document.querySelectorAll('.site-mobile-chrome').length===1 &&
                            target.id==='main' && target.tabIndex===-1 &&
                            !!(rail.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING) &&
                            !!(mobile.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING);
                      }"""))
                page.locator('a.skip').focus()
                page.keyboard.press('Enter')
                check(f'{route} {width}px {theme} native skip focuses content',
                      page.evaluate("""() => location.hash==='#main' &&
                        document.activeElement===document.querySelector('main.term-shell > header.hero')"""))
                page.keyboard.press('Tab')
                check(f'{route} {width}px {theme} next Tab bypasses navigation',
                      page.evaluate("""() => !document.activeElement.closest('.site-chrome,.site-mobile-chrome')"""))
                if width == 390 and theme == 'dark' and route.endswith('pytorch.html'):
                    page.screenshot(path=str(out / 'native-skip-profile-390-dark.png'))
    page.emulate_media(color_scheme='light')


    # The guided demo formerly used its own large heading and skipped the
    # article heading entirely. Compare it directly with Discover, including
    # native no-JavaScript keyboard traversal at phone/tablet/desktop sizes.
    for width in (320,390,768,1280):
        for theme in ('light','dark'):
            page.set_viewport_size({'width':width,'height':844 if width<=650 else 900})
            page.goto(base+'index.html')
            page.evaluate('(t)=>document.documentElement.dataset.theme=t', theme)
            editorial_font=page.locator('.discover-heading h1').evaluate('el=>getComputedStyle(el).fontFamily')
            page.goto(base+'demo.html')
            page.evaluate('(t)=>document.documentElement.dataset.theme=t', theme)
            hero=page.locator('main > header#main')
            check(f'Guided demo {width}px {theme} inherits shared editorial heading',
                  hero.count()==1 and hero.get_attribute('tabindex')=='-1'
                  and hero.locator('.discover-heading h1').count()==1
                  and hero.locator('h1').evaluate('el=>getComputedStyle(el).fontFamily')==editorial_font
                  and page.locator('nav.site-chrome .site-chrome__links a').count()==7
                  and page.locator('#quick-tour article').count()==4
                  and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            page.locator('a.skip').focus()
            page.keyboard.press('Enter')
            check(f'Guided demo {width}px {theme} no-JS skip reaches article before walkthrough',
                  page.evaluate('location.hash==="#main" && document.activeElement===document.querySelector("main > header#main")'))
            if width==390 and theme=='dark':
                page.screenshot(path=str(out/'demo-shared-heading-390-dark.png'))
    page.emulate_media(color_scheme='light')

    static.close()
    # Open pages from different existing site families should not retain a
    # stale palette after a saved choice changes in another tab. Exercise the
    # real native theme controls, not just a synthetic CSS class swap.
    for width in (320, 390, 768, 1280):
        shared = browser.new_context(viewport={'width':width,'height':844 if width <= 650 else 900})
        source = shared.new_page()
        target = shared.new_page()
        source.goto(base + 'about.html')
        target.goto(base + 'technology/index.html')
        source.evaluate("""() => {
            document.documentElement.dataset.theme = 'light';
            localStorage.setItem('atlas.theme','light');
        }""")
        target.wait_for_function("document.documentElement.dataset.theme === 'light'")
        if width <= 650:
            source.locator('details.site-mobile-chrome__nav > summary').click()
        toggle = source.locator('button.site-chrome__theme-toggle:visible')
        for expected in ('dark', 'light'):
            toggle.click()
            target.wait_for_function("(t) => document.documentElement.dataset.theme === t", arg=expected)
            check(f'{width}px cross-tab theme follows shared controls ({expected})',
                  target.locator('.site-chrome__theme-toggle').evaluate_all(
                      "(els, dark) => els.length === 2 && els.every(e => e.getAttribute('aria-pressed') === String(dark))",
                      expected == 'dark'))
        shared.close()
    context=browser.new_context(viewport={'width':1440,'height':1050},reduced_motion='reduce')
    page=context.new_page()
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    # The same source-backed content stays useful while checksum-checked
    # Research data is unavailable, and yields to the live cards only on success.
    page.route('**/data/papers-01.json', lambda route: route.abort())
    page.goto(base+'research.html')
    page.wait_for_function("document.querySelector('#loading-status')?.textContent.includes('Catalog could not load:')")
    check('Research network failure retains accessible preview and retry state',
          page.locator('#scriptfree-research-catalog').is_visible()
          and not page.evaluate("document.documentElement.classList.contains('atlas-research-ready')")
          and page.get_by_role('button', name='Retry loading').is_visible())
    page.unroute('**/data/papers-01.json')
    page.reload()
    page.wait_for_function("document.documentElement.classList.contains('atlas-research-ready')", timeout=45000)
    check('Research hides its preview only after all validated cards render',
          not page.locator('#scriptfree-research-catalog').is_visible()
          and page.locator('#results > article.card').count() == 30)
    page.goto(base)
    page.locator('#catalog-loading').wait_for(state='detached')
    hydrated_nav=page.locator('#navigation a.nav-link').evaluate_all(
        "(els)=>els.map(a=>[a.getAttribute('href'),a.textContent.replace(/\\s+/g,' ').trim()])")
    # The one intentional canonical upgrade moves the legacy Research hash
    # entry to the existing native workspace. Every label, position and other
    # destination must remain identical; do not weaken the navigation contract.
    expected_hydrated_nav = [
        ['research.html' if href == '#/papers' else href, label]
        for href, label in initial_nav
    ]
    check('sidebar order and labels stay stable with one canonical Research destination',
          hydrated_nav == expected_hydrated_nav
          and sum(href == 'research.html' for href, _ in hydrated_nav) == 1
          and all(href != '#/papers' for href, _ in hydrated_nav))
    # A keyboard-activated sidebar link used to keep focus in the old navigation,
    # rather than placing the user at the newly rendered workspace content.
    check('initial hydration does not steal keyboard focus',
          page.evaluate('document.activeElement === document.body'))
    page.locator('#navigation a[data-view="dictionary"]').focus()
    page.keyboard.press('Enter')
    page.locator('#collection h3 a').first.wait_for()
    check('dictionary link opens the native searchable tab',page.url.endswith('#/dictionary'))
    check('keyboard route moves focus into newly rendered main content',
          page.evaluate("document.activeElement.id === 'main'"))
    page.locator('#local-query').fill('transformer')
    check('typing within a catalog preserves the search field focus',
          page.evaluate("document.activeElement.id === 'local-query'"))
    page.locator('#navigation a[data-view="technologies"]').click()
    # The previous dictionary already has #collection links, so waiting for the
    # selector alone can race the async hashchange/route handler.
    page.wait_for_function("""() =>
        document.querySelector('#navigation a[data-view="technologies"]').getAttribute('aria-current') === 'page'
        && document.activeElement.id === 'main'""")
    check('technology link opens the native searchable tab',page.url.endswith('#/technologies'))
    check('changing main sections keeps focus in the active landmark',
          page.evaluate("document.activeElement.id === 'main'"))
    # A delayed dictionary input must never become a technology filter.
    # Dispatch input and change the hash in the same task so the 150ms
    # debounce is pending as the actual workspace navigation begins.
    page.goto(base+'#/dictionary')
    page.wait_for_function("""() =>
        document.querySelector('#navigation a[data-view="dictionary"]').getAttribute('aria-current') === 'page'
        && document.querySelector('#local-query')""")
    page.evaluate("""() => {
        const input = document.querySelector('#local-query');
        input.value = 'atlas-obsolete-query-no-results-1129';
        input.dispatchEvent(new Event('input', {bubbles:true}));
        location.hash = '#/technologies';
    }""")
    page.wait_for_function("""() =>
        document.querySelector('#navigation a[data-view="technologies"]').getAttribute('aria-current') === 'page'
        && document.querySelector('#local-query')""")
    # Allow the superseded debounce deadline to pass before asserting state.
    page.wait_for_timeout(250)
    check('pending dictionary search cannot filter a different workspace',
          page.url.endswith('#/technologies')
          and page.locator('#local-query').input_value() == ''
          and page.locator('.tech-grid .card button[data-compare]').count() >= 2)
    # Opening a hash-linked record replaces the card that originally held
    # keyboard focus. Closing that modal must not strand users on BODY.
    page.goto(base+'#/papers')
    page.locator('#catalog-loading').wait_for(state='detached')
    paper_link=page.locator('.paper-row h3 a').first
    paper_link.focus()
    page.keyboard.press('Enter')
    page.wait_for_function("document.getElementById('record-dialog').open")
    check('keyboard-opened paper shows an accessible modal',
          page.evaluate("document.activeElement.closest('#record-dialog') !== null"))
    page.keyboard.press('Escape')
    page.wait_for_function("!document.getElementById('record-dialog').open")
    check('Escape from a keyboard-opened record restores its original link',
          paper_link.evaluate('(el) => el === document.activeElement')
          and page.evaluate("location.hash.startsWith('#/papers') && !location.hash.includes('record=')"))
    paper_href = paper_link.get_attribute('href')
    page.goto(base + 'index.html' + paper_href)
    page.reload()
    page.wait_for_function("document.getElementById('record-dialog').open")
    page.keyboard.press('Escape')
    page.wait_for_function("!document.getElementById('record-dialog').open")
    check('Escape from a direct record link without an opener restores the main landmark',
          page.evaluate("document.activeElement.id === 'main' && location.hash.startsWith('#/papers') && !location.hash.includes('record=')"))
    paper_link.focus()
    page.keyboard.press('Enter')
    page.wait_for_function("document.getElementById('record-dialog').open")
    page.go_back()
    page.wait_for_function("!document.getElementById('record-dialog').open")
    check('browser Back from a keyboard-opened record restores its original link',
          paper_link.evaluate('(el) => el === document.activeElement'))
    # The offline dictionary can navigate between related records in a native
    # modal. Check the actual generated application at every shared breakpoint.
    for width in (320, 390, 768, 1280):
        for theme in ('light', 'dark'):
            focus_context = browser.new_context(viewport={'width':width,'height':900}, color_scheme=theme, reduced_motion='reduce')
            focus_page = focus_context.new_page()
            focus_page.goto(base + 'downloads/Atlas_Demo_Offline.html#/dictionary')
            opener = focus_page.locator('#collection h3 a').first
            opener.wait_for(state='visible')
            opener.focus()
            focus_page.keyboard.press('Enter')
            modal = focus_page.locator('#record-dialog')
            modal.wait_for(state='visible')
            focus_page.keyboard.press('Escape')
            modal.wait_for(state='hidden')
            check(f'offline {width}px {theme} record restores original link', opener.evaluate('(el) => el === document.activeElement'))
            opener.focus()
            focus_page.keyboard.press('Enter')
            modal.wait_for(state='visible')
            related = modal.locator('a[href^="#/dictionary?record="]').first
            related.wait_for(state='visible')
            old_title = modal.locator('#record-title').inner_text()
            related.focus()
            focus_page.keyboard.press('Enter')
            focus_page.wait_for_function("(old) => document.querySelector('#record-title').textContent !== old", arg=old_title)
            check(f'offline {width}px {theme} related record retains modal focus',
                  focus_page.evaluate("document.activeElement.closest('#record-dialog') !== null"))
            focus_page.keyboard.press('Escape')
            modal.wait_for(state='hidden')
            check(f'offline {width}px {theme} nested close restores original link', opener.evaluate('(el) => el === document.activeElement'))
            focus_context.close()
    # Removing a comparison from the floating dock previously detached the
    # focused button and returned keyboard users to the document body.
    page.goto(base+'#/technologies')
    page.locator('#catalog-loading').wait_for(state='detached')
    comparisons=page.locator('.tech-grid .card button[data-compare]')
    # A detached loading indicator can precede async card painting after hash navigation.
    # Wait for the actual interactive control before testing dock keyboard behavior.
    comparisons.first.wait_for(state='visible')
    comparisons.nth(0).click()
    comparisons.nth(1).click()
    dock_remove=page.locator('#compare-dock button[data-compare]')
    check('comparison dock starts with two selected tools',dock_remove.count()==2)
    dock_remove.first.focus()
    page.keyboard.press('Enter')
    check('removing a tool keeps focus on the remaining dock control',
          dock_remove.count()==1 and
          page.evaluate("document.activeElement === document.querySelector('#compare-dock button[data-compare]')"))
    page.keyboard.press('Enter')
    check('removing the last tool returns focus to main content',
          page.evaluate("document.querySelector('#compare-dock').hidden && document.activeElement.id === 'main'"))
    # Standalone technology comparison must preserve keyboard context just
    # like the workspace. Selection changes must not replace open cards.
    page.goto(base + 'technologies.html')
    standalone = page.locator('.tech-card .card-actions > button')
    standalone.first.wait_for(state='visible')
    disclosure = page.locator('.tech-card > details').first
    disclosure.locator('summary').first.click()
    standalone.first.focus()
    page.keyboard.press('Enter')
    check('standalone comparison preserves focus and open evidence',
          standalone.first.get_attribute('aria-pressed') == 'true'
          and standalone.first.evaluate('(el) => el === document.activeElement')
          and disclosure.evaluate('(el) => el.open'))
    for i in (1, 2):
        standalone.nth(i).focus()
        page.keyboard.press('Enter')
    check('standalone comparison preserves the three-tool limit',
          standalone.nth(3).is_disabled()
          and page.locator('#compare-button').inner_text() == 'Compare selected (3)')
    page.keyboard.press('Enter')
    check('standalone comparison removal keeps focus and re-enables other tools',
          standalone.nth(2).get_attribute('aria-pressed') == 'false'
          and standalone.nth(2).evaluate('(el) => el === document.activeElement')
          and standalone.nth(3).is_enabled()
          and disclosure.evaluate('(el) => el.open'))
    page.goto(base)
    # Static Discover includes the same daily title and topic links. Wait for
    # catalog hydration before testing the enhanced router's focus behavior.
    page.locator('#catalog-loading').wait_for(state='detached', timeout=45000)
    page.locator('#daily-panel-title').wait_for()

    check('new brand and requested palette render', page.get_by_role('link',name='AI Updates home',exact=True).is_visible() and page.evaluate("getComputedStyle(document.body).backgroundColor")=='rgb(246, 246, 242)')
    # The input's native outline is intentionally suppressed; the enclosing search
    # control must provide a visible full-field focus indicator instead.
    focus_ring = """() => {
        const input = document.querySelector('#global-query');
        const shell = document.querySelector('.global-search');
        const style = getComputedStyle(shell);
        return document.activeElement === input && shell.matches(':focus-within')
            && style.outlineStyle === 'solid'
            && parseFloat(style.outlineWidth) >= 3
            && parseFloat(style.outlineOffset) >= 2;
    }"""
    page.locator('#global-query').focus()
    check('global search has a visible full-field focus ring in light theme', page.evaluate(focus_ring))
    page.screenshot(path=str(out/'desktop.png'),full_page=True)
    tools_topic = page.get_by_role('navigation',name='Discover topics').get_by_role('link',name='Tools & models',exact=True)
    tools_topic.focus()
    check('keyboard focus reaches the hydrated Discover topic link',
          tools_topic.evaluate('(el) => el === document.activeElement'))
    page.keyboard.press('Enter')
    page.wait_for_function("document.querySelectorAll('.discovery-card').length===2")
    check('topic tabs filter the editorial collection', page.locator('.discovery-card').count()==2 and 'topic=tools' in page.url)
    check('re-rendering discovery topics does not strand focus on a removed link',
          page.evaluate("document.activeElement.id === 'main'"))
    page.reload();page.locator('#catalog-loading').wait_for(state='detached')
    check('topic survives direct reload', page.locator('.discovery-card').count()==2)
    page.get_by_role('navigation',name='Discover topics').get_by_role('link',name='Research',exact=True).click()
    page.wait_for_function("document.querySelectorAll('.discovery-card').length===1")
    check('research tab displays the relevant reference', 'model doing inside' in page.locator('.discovery-card h3').inner_text())
    page.get_by_role('button',name='Toggle color theme',exact=True).click()
    page.locator('#global-query').focus()
    check('global search focus indicator remains visible in dark theme', page.evaluate(focus_ring))
    check('dark theme uses deep evergreen and fits the page', page.evaluate("getComputedStyle(document.body).backgroundColor")=='rgb(24, 33, 30)' and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    page.get_by_role('button',name='Toggle color theme',exact=True).click()
    page.set_viewport_size({'width':390,'height':844})
    page.goto(base)
    page.locator('#catalog-loading').wait_for(state='detached')
    check('mobile discovery has no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    # Compact catalog inputs were below 16px and triggered viewport zoom on iOS Safari.
    # Assert computed styles and touch geometry on actual phone-sized browser layouts.
    for mobile_width, mobile_height in ((390, 844), (320, 700)):
        page.set_viewport_size({'width':mobile_width, 'height':mobile_height})
        page.goto(base+'index.html#/dictionary')
        page.locator('#local-query').wait_for()
        check(f'{mobile_width}px catalog search/filter controls prevent focus zoom', page.evaluate("""() => {
            const selectors = ['#global-query', '#local-query', '.filter-row select'];
            const controls = selectors.map(selector => document.querySelector(selector));
            return controls.every(el => el && Number.parseFloat(getComputedStyle(el).fontSize) >= 16)
                && document.querySelector('.global-search').getBoundingClientRect().height >= 44
                && controls.slice(1).every(el => el.getBoundingClientRect().height >= 44)
                && document.documentElement.scrollWidth <= innerWidth;
        }"""))
    page.set_viewport_size({'width':390,'height':844})
    page.goto(base)
    page.locator('#catalog-loading').wait_for(state='detached')
    page.locator('#global-query').focus()
    check('global search focus ring fits 390px mobile view', page.evaluate(focus_ring) and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    page.screenshot(path=str(out/'mobile.png'),full_page=True)
    check('closed mobile drawer is hidden from keyboard and accessibility tree',
          not page.locator('#sidebar').is_visible())
    page.locator('#discover-mobile-nav > summary').focus()
    page.keyboard.press('Tab')
    check('Tab bypasses the closed mobile drawer',
          page.evaluate("!document.activeElement.closest('#sidebar')"))
    page.locator('#discover-mobile-nav > summary').click()
    # Native <details> toggle dispatch is queued after the click's default
    # action. Wait for the shared isolation handler instead of racing that task;
    # a broken handler still fails this assertion at the bounded timeout.
    page.wait_for_function("""() => document.querySelector('#main').inert
        && document.activeElement.matches('#discover-mobile-nav > summary')""", timeout=3000)
    check('native drawer keeps its trigger focused and isolates background content',
          page.evaluate("document.activeElement.matches('#discover-mobile-nav > summary') && document.querySelector('#main').inert"))
    page.keyboard.press('Shift+Tab')
    check('Shift-Tab wraps inside the open drawer',
          page.evaluate("!!document.activeElement.closest('#discover-mobile-nav')"))
    page.keyboard.press('Escape')
    page.wait_for_function("""() => !document.getElementById('discover-mobile-nav').open
        && !document.querySelector('#main').inert
        && document.activeElement.matches('#discover-mobile-nav > summary')""", timeout=3000)
    check('Escape closes shared native drawer and restores trigger focus',
          page.evaluate("document.activeElement.matches('#discover-mobile-nav > summary') && !document.getElementById('discover-mobile-nav').open && !document.querySelector('#main').inert"))
    page.locator('#discover-mobile-nav > summary').click()
    page.locator('#discover-mobile-nav .site-mobile-chrome__menu a[href="#/games"]').click()
    page.locator('#start-quiz').wait_for()
    check('mobile navigation retains native Quiz and Match',page.locator('#start-match').is_visible() and page.locator('#discover-mobile-nav').evaluate('el => !el.open'))
    # Discover used to hide its only theme button inside the desktop sidebar.
    # Its shared native mobile drawer should expose the same functional action
    # as the standalone pages, with persistence across direct page navigation.
    page.evaluate("document.documentElement.dataset.theme='dark';localStorage.setItem('atlas.theme','dark')")
    page.locator('#discover-mobile-nav > summary').click()
    discover_theme = page.locator('#discover-mobile-nav .site-chrome__theme-toggle')
    check('Discover shares one visible mobile drawer theme action',
          discover_theme.count() == 1 and discover_theme.is_visible())
    discover_theme.click()
    check('Discover native drawer switches and saves light theme',
          page.evaluate("document.documentElement.dataset.theme==='light' && localStorage.getItem('atlas.theme')==='light'"))
    page.goto(base+'about.html')
    check('standalone About preserves Discover mobile appearance selection',
          page.evaluate("document.documentElement.dataset.theme==='light'"))
    page.locator('details.site-mobile-chrome__nav > summary').click()
    about_theme = page.locator('.site-mobile-chrome__menu .site-chrome__theme-toggle')
    check('About exposes the same shared mobile appearance action',
          about_theme.count() == 1 and about_theme.is_visible())
    about_theme.click()
    check('About switches back to dark and persists across pages',
          page.evaluate("document.documentElement.dataset.theme==='dark' && localStorage.getItem('atlas.theme')==='dark'"))
    page.goto(base+'index.html#/games')
    page.locator('#start-quiz').wait_for()
    check('returning to Discover retains the theme selected on About',
          page.evaluate("document.documentElement.dataset.theme==='dark'"))
    # Native mobile drawers used to leave focused links hidden after tapping
    # outside; BFCache could also restore an open menu with inert surroundings.
    # Exercise the actual shared chrome on editorial and generated pages.
    for width,height in ((320,700),(390,844)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            for route in ('about.html','technology/TECH-0216-pytorch.html'):
                page.goto(base+route)
                page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
                drawer=page.locator('details.site-mobile-chrome__nav')
                trigger=drawer.locator(':scope > summary')
                trigger.click()
                page.wait_for_function("document.querySelector('.site-mobile-chrome__search').inert")
                drawer.locator('.site-mobile-chrome__menu > a[href]').last.focus()
                # Dispatch on the document outside the modal; real background
                # nodes are inert and browser hit testing retargets their events.
                page.evaluate("document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))")
                check(f'{route} {width}px {theme} outside dismissal restores visible trigger and content',
                      not drawer.evaluate('el=>el.open')
                      and page.evaluate("document.activeElement.matches('details.site-mobile-chrome__nav > summary')")
                      and not page.locator('.site-mobile-chrome__search').evaluate('el=>el.inert')
                      and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
                trigger.click()
                page.wait_for_function("document.querySelector('.site-mobile-chrome__search').inert")
                page.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
                check(f'{route} {width}px {theme} restored page clears stale modal isolation',
                      not drawer.evaluate('el=>el.open')
                      and not page.locator('.site-mobile-chrome__search').evaluate('el=>el.inert')
                      and page.evaluate("document.activeElement.matches('details.site-mobile-chrome__nav > summary')"))
                if width==390 and theme=='dark':
                    page.screenshot(path=str(out/f'drawer-dismissed-{route.replace("/", "-")}.png'))
    # BFCache may resurrect a stale theme after a visitor changes appearance
    # elsewhere. Verify shared buttons and the restored theme in both modes.
    for width,height in ((320,700),(390,844),(768,900),(1280,900)):
        page.set_viewport_size({'width':width,'height':height})
        for route in ('about.html','technology/TECH-0216-pytorch.html'):
            page.goto(base+route)
            for saved in ('dark','light'):
                page.evaluate("""(saved) => {
                    document.documentElement.dataset.theme = saved === 'dark' ? 'light' : 'dark';
                    localStorage.setItem('atlas.theme', saved);
                    window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}));
                }""", saved)
                buttons=page.locator('.site-chrome__theme-toggle')
                observed_theme = page.evaluate('document.documentElement.dataset.theme')
                observed_buttons = [(b.get_attribute('aria-pressed'), b.text_content())
                                    for b in buttons.all()]
                correct = (observed_theme == saved and len(observed_buttons) >= 1
                           and all(pressed == str(saved == 'dark').lower()
                                   and saved.title() + ' theme' in (label or '')
                                   for pressed, label in observed_buttons))
                if not correct:
                    print(f'BFCache theme diagnostic: {route} {width}px expected={saved} got={observed_theme}, controls={observed_buttons}', flush=True)
                check(f'{route} {width}px cached page restores {saved} appearance', correct)
    # Real Back/Forward navigation must preserve the canonical destination and
    # leave the returning page navigable, regardless of BFCache eligibility.
    page.set_viewport_size({'width':390,'height':844})
    page.goto(base+'about.html')
    page.locator('details.site-mobile-chrome__nav > summary').click()
    page.locator('details.site-mobile-chrome__nav nav a[href$="playbooks.html"]').click()
    page.wait_for_url('**/playbooks.html')
    page.go_back()
    page.wait_for_url('**/about.html')
    check('browser Back restores a usable standalone workspace after drawer navigation',
          not page.locator('details.site-mobile-chrome__nav').evaluate('el=>el.open')
          and not page.locator('.site-mobile-chrome__search').evaluate('el=>el.inert'))

    # Slash now focuses the shared real field on the current page, so visitors
    # can type immediately without an extra cross-page navigation. A real
    # submission must still reach the existing Discover catalog results.
    # Compare actual focused inputs (including placeholder contrast), not just
    # their outer search-box dimensions. The archive retains its own search
    # filters; this is only the real site-wide search in the shared chrome.
    search_field_metrics = """el => {
        const s=getComputedStyle(el), p=getComputedStyle(el,'::placeholder');
        const f=getComputedStyle(el.closest('form'));
        const luminance=color=>color.match(/[0-9.]+/g).slice(0,3)
            .map(Number).map(x=>x/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4)
            .reduce((sum,x,i)=>sum+x*[0.2126,0.7152,0.0722][i],0);
        const a=luminance(p.color), b=luminance(f.backgroundColor);
        return {appearance:[s.fontSize,s.fontWeight,s.lineHeight,s.padding,
                            f.outlineColor,f.outlineWidth,f.outlineOffset],
                contrast:(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05),
                opacity:p.opacity};
    }"""
    for width, height in ((320,700),(390,844),(768,900),(1280,900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            page.locator('#global-query').focus()
            reference=page.locator('#global-query').evaluate(search_field_metrics)
            check(f'Discover {width}px {theme} search placeholder meets normal-text contrast',
                  reference['contrast']>=4.5 and reference['opacity']=='1')
            for route in ('about.html','technology/TECH-0216-pytorch.html','whats-new.html'):
                page.goto(base+route)
                page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
                page.keyboard.press('/')
                observed=page.locator('.site-mobile-chrome__search-input').evaluate(search_field_metrics)
                check(f'{route} {width}px {theme} shares live search appearance and contrast',
                      observed['appearance']==reference['appearance']
                      and observed['contrast']>=4.5 and observed['opacity']=='1')
                check(f'{route} {width}px {theme} slash focuses live search without leaving',
                      page.locator('.site-mobile-chrome__search-input').is_visible()
                      and page.evaluate("document.activeElement?.classList.contains('site-mobile-chrome__search-input') === true")
                      and page.evaluate("(r) => location.pathname.endsWith('/'+r)", route)
                      and page.evaluate("document.documentElement.dataset.theme") == theme
                      and page.evaluate("sessionStorage.getItem('atlas.searchShortcutPending') === null"))
                if (width,theme,route)==(390,'dark','about.html'):
                    page.locator('.site-mobile-chrome__search-input').fill('reward hacking')
                    page.locator('.site-mobile-chrome__search-input').press('Enter')
                    page.wait_for_url('**/index.html#/search?q=reward%20hacking')
                    page.locator('#catalog-loading').wait_for(state='detached',timeout=45000)
                    check('cross-page native search submits an actual catalog query',
                          page.locator('#page h1').inner_text()=='Search the whole atlas.'
                          and page.locator('#all-query').input_value()=='reward hacking')
                    page.screenshot(path=str(out/'cross-page-slash-search-390-dark.png'))
    # Activating the shared native submit control must still focus the hydrated
    # Discover input after the search route opens.
    for width,height in ((320,700),(390,844)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            for route in ('about.html','technology/TECH-0216-pytorch.html'):
                page.goto(base+route)
                page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
                page.locator('.site-mobile-chrome__search-submit').click()
                page.wait_for_url('**/index.html#/search')
                page.wait_for_function("() => document.activeElement?.id === 'global-query'", timeout=10000)
                check(f'{route} {width}px {theme} live search submit focuses actual input',
                      page.locator('#global-query').is_visible()
                      and page.evaluate("document.documentElement.dataset.theme") == theme
                      and page.evaluate("sessionStorage.getItem('atlas.searchShortcutPending') === null"))

    page.goto(base+'terms/MLD-1039-reward-hacking.html')
    check('rebranded expanded guide retains primary citations',page.locator('h1').inner_text()=='Reward hacking' and page.get_by_role('heading',name='Sources for the expanded explanation',exact=True).is_visible())
    check('mobile term guide fits the viewport',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    # Shared desktop header comparisons must survive cross-page navigation at
    # representative phone, tablet, and desktop widths in both saved themes.
    for width, height in ((320, 700), (390, 844), (768, 900), (1280, 900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'research.html')
            page.evaluate("(theme) => { localStorage.setItem('atlas.theme', theme); document.documentElement.dataset.theme = theme; }",theme)
            check(f'Research {width}px {theme} header keeps its section identity',
                  page.locator('.research-mobile-topbar').get_attribute('data-page-label')=='Research library'
                  and page.evaluate("document.documentElement.dataset.theme") == theme)
            if (width,theme) in ((390,'dark'),(1280,'light')):
                page.screenshot(path=str(out/f'research-{width}-{theme}.png'))
            page.goto(base+'about.html')
            check(f'About {width}px {theme} keeps the shared section and saved appearance',
                  page.locator('.directory-mobile-topbar').get_attribute('data-page-label')=='About'
                  and page.evaluate("document.documentElement.dataset.theme") == theme)
    # Cross-page interaction check in both themes and at phone/tablet/desktop
    # sizes: real archive links must still work and return to the right subpage.
    for width, height in ((320, 700), (390, 844), (768, 900), (1280, 900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'about.html')
            page.evaluate('(t) => localStorage.setItem("atlas.theme", t)', theme)
            for route, label in (('catalog-review.html','Catalog review'),
                                 ('hardware-review.html','Hardware evidence')):
                page.goto(base+route)
                header=page.locator('.site-mobile-chrome')
                check(f'{route} {width}px {theme} shows its own identity under the daily section',
                      header.get_attribute('data-page-label')==label
                      and page.locator('.site-chrome__links a[aria-current="location"]').text_content()=='What’s New Today'
                      and page.evaluate('document.documentElement.dataset.theme')==theme
                      and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
                if (width,theme)==(1280,'light'):
                    page.screenshot(path=str(out/f'editorial-subpage-{route}-desktop-light.png'))
                if width<=650:
                    page.locator('details.site-mobile-chrome__nav > summary').click()
                    page.locator('details.site-mobile-chrome__nav a[href="whats-new.html"]').click()
                else:
                    page.locator('.site-chrome__links a[aria-current="location"]').click()
                check(f'{route} {width}px {theme} navigates to the actual daily archive',
                      page.url.split('?')[0].endswith('/whats-new.html')
                      and page.locator('.site-mobile-chrome').get_attribute('data-page-label')=='What’s New Today')
                page.go_back()
                # Back/Forward Cache can restore the history entry before the
                # browser has committed the old document's visible frame.
                # Wait for the same observable route and header, not a timeout.
                page.wait_for_function("""([target, name]) =>
                    location.pathname.endsWith('/' + target) &&
                    document.querySelector('.site-mobile-chrome')?.dataset.pageLabel === name
                """, arg=[route, label], timeout=10000)
                check(f'{route} {width}px {theme} Back restores editorial identity',
                      page.url.split('?')[0].endswith('/'+route)
                      and page.locator('.site-mobile-chrome').get_attribute('data-page-label')==label)

    # Existing landing-page hero spacing used unrelated 38-56px offsets, so
    # moving between Discover and the archive/directories changed the vertical
    # reading frame. Compare actual first content, not just CSS declarations.
    landing_intros = (
        ('about.html', 'main.term-shell > header.hero .eyebrow'),
        ('terms/index.html', 'main.term-shell > header.hero .eyebrow'),
        ('technology/index.html', 'main.term-shell > header.hero .eyebrow'),
        ('technologies.html', '.tech-shell > main > section.tech-hero .eyebrow'),
        ('playbooks.html', '.playbook-shell > main > section.playbook-hero .eyebrow'),
        ('whats-new.html', '.shell > main > header .discover-heading .eyebrow'),
    )
    for width, height in ((768, 900), (1280, 900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.locator('.discover-heading .eyebrow').wait_for()
            page.evaluate("(theme) => { localStorage.setItem('atlas.theme', theme); document.documentElement.dataset.theme = theme; }",theme)
            discover_top=page.locator('.discover-heading .eyebrow').evaluate(
                'el => el.getBoundingClientRect().top')
            if (width,theme) == (1280,'light'):
                page.screenshot(path=str(out/'intro-discover-1280-light.png'),full_page=False)
            for route, selector in landing_intros:
                page.goto(base+route)
                intro=page.locator(selector)
                intro.wait_for()
                intro_top=intro.evaluate('el => el.getBoundingClientRect().top')
                if abs(intro_top-discover_top) > 36:
                    print('INTRO ALIGNMENT DIAGNOSTIC', route, width, theme,
                          'discover_top', discover_top, 'intro_top', intro_top,
                          'delta', intro_top-discover_top, flush=True)
                check(f'{route} {width}px {theme} intro aligns with Discover workspace',
                      abs(intro_top-discover_top) <= 36
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                      and page.evaluate('document.documentElement.dataset.theme') == theme)
                if width==1280 and theme=='light' and route in ('about.html','playbooks.html','whats-new.html'):
                    page.screenshot(path=str(out/('intro-'+route.replace('.html','')+'-1280-light.png')),full_page=False)

    # Compare the shared heading container itself, not page-specific text line boxes.
    # All four widths use Discover's actual reading inset, including the mobile bar.
    for width, height in ((320, 900), (390, 900), (768, 900), (1280, 900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("(t) => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            baseline = page.locator('.discover-heading').first.evaluate('el => el.getBoundingClientRect().top')
            for route in ('whats-new.html','technologies.html','research.html','playbooks.html',
                          'games.html','about.html','demo.html','hardware-review.html','catalog-review.html',
                          'terms/index.html','technology/index.html'):
                page.goto(base+route, wait_until='load')
                heading = page.locator('.discover-heading').first
                heading.wait_for()
                top = heading.evaluate('el => el.getBoundingClientRect().top')
                gap = heading.evaluate("""el => el.nextElementSibling.getBoundingClientRect().top
                    - el.querySelector('h1').getBoundingClientRect().bottom""")
                check(f'{route} {width}px {theme} shares compact heading-to-prose gap', 14 <= gap <= 19)
                check(f'{route} {width}px {theme} shares Discover responsive intro baseline',
                      abs(top-baseline)<=2 and page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                      and page.evaluate('document.documentElement.dataset.theme')==theme)

    # Intro copy on the demo and catalog review shares the Research rhythm.
    # Compare computed styles and actual spacing, not just CSS class names.
    intro_metrics = """el => {
        const heading = el.parentElement.querySelector('.discover-heading h1, :scope > h1');
        const style = getComputedStyle(el);
        return {font:style.fontSize,line:style.lineHeight,measure:style.maxWidth,
                gap:Math.round(el.getBoundingClientRect().top-heading.getBoundingClientRect().bottom)};
    }"""
    for width, height in ((320, 900), (390, 900), (768, 900), (1280, 900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("(t) => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            label_metrics = """el => {
                const s=getComputedStyle(el);
                return [s.fontSize,s.lineHeight,s.fontWeight,s.letterSpacing,s.color,s.marginBottom];
            }"""
            discover_label = page.locator('.discover-heading .eyebrow').first
            discover_label.wait_for(state='visible')
            reference_label = discover_label.evaluate(label_metrics)
            check(f'Discover {width}px {theme} uses readable workspace label',
                  reference_label[:3] == ['10px','15px','700'])
            page.goto(base+'research.html')
            reference = page.locator('section.hero > p:not(.eyebrow)').first.evaluate(intro_metrics)
            check(f'Research {width}px {theme} editorial reading scale',
                  reference['font']==('16px' if width<=650 else '17px'))
            for route in ('demo.html','catalog-review.html'):
                page.goto(base+route)
                lead = page.locator('header#main > .lead')
                lead.wait_for()
                actual = lead.evaluate(intro_metrics)
                check(f'{route} {width}px {theme} shares editorial intro copy rhythm',
                      actual['font']==reference['font']
                      and actual['line']==reference['line']
                      and actual['measure']==reference['measure']
                      and abs(actual['gap']-reference['gap'])<=2
                      and page.evaluate('document.documentElement.dataset.theme')==theme
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))

            # The native and hash-route Games landings now use the same
            # editorial lead rule as Research and both directories.
            for route, selector in (
                ('games.html', 'main > .hero > div > .lead'),
                ('index.html#/games', '.atlas-games > .hero > div > .lead'),
                ('playbooks.html', '.playbook-shell > main > .playbook-hero > p'),
                ('technologies.html', '.tech-shell > main > .tech-hero > p'),
            ):
                page.goto(base+route)
                lead = page.locator(selector)
                lead.wait_for(state='visible')
                actual = lead.evaluate(intro_metrics)
                check(f'{route} {width}px {theme} uses the shared editorial lead',
                      actual['font']==reference['font']
                      and actual['line']==reference['line']
                      and actual['measure']!='none'
                      and page.evaluate('document.documentElement.dataset.theme')==theme
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))

            # Reference articles and directory introductions share the same lead
            # type, including concept index copy which has no .lead class.
            for route in (
                'about.html', 'terms/index.html', 'technology/index.html',
                'terms/MLD-0002-ablation-study.html',
                'technology/TECH-0303-tohoku-aisin-16-nm-stt-mram-edge-ai-soc.html',
            ):
                page.goto(base+route)
                lead = page.locator('main.term-shell > header.hero > p:not(.eyebrow)').first
                lead.wait_for(state='visible')
                actual = lead.evaluate(intro_metrics)
                check(f'{route} {width}px {theme} shares reference intro typography',
                      actual['font']==reference['font']
                      and actual['line']==reference['line']
                      and actual['measure']==reference['measure']
                      and page.evaluate('document.documentElement.dataset.theme')==theme
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
                label = page.locator('main.term-shell > header.hero .eyebrow').first
                label.wait_for(state='visible')
                check(f'{route} {width}px {theme} shares Discover reference metadata label',
                      label.evaluate(label_metrics) == reference_label
                      and bool(label.inner_text().strip())
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
                if width==390 and theme=='dark':
                    lead.screenshot(path=str(out/f'reference-intro-{route.replace("/", "-")}.png'))

    # Demo presentation notes reuse the existing editorial info surface.
    callout_metrics = """el => {
        const s = getComputedStyle(el);
        return [s.backgroundColor,s.color,s.borderLeftColor,s.borderLeftWidth,
                s.borderTopWidth,s.borderRadius,s.padding,s.fontSize,s.lineHeight];
    }"""
    for width, height in ((320, 900), (390, 900), (768, 900), (1280, 900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("(t) => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            page.goto(base+'research.html')
            reference = page.locator('main > .notice').evaluate(callout_metrics)
            page.goto(base+'catalog-review.html')
            check(f'Review {width}px {theme} uses shared evidence callout',
                  page.locator('main .notice').first.evaluate(callout_metrics)==reference)
            page.goto(base+'demo.html')
            notes=page.locator('main > section.note.site-info-callout')
            check(f'Demo {width}px {theme} shares editorial callout appearance',
                  notes.count()==2 and all(n.evaluate(callout_metrics)==reference for n in notes.all())
                  and page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                  and page.evaluate('document.documentElement.dataset.theme')==theme
                  and notes.first.get_attribute('aria-labelledby')=='opening'
                  and notes.last.get_attribute('aria-labelledby')=='feedback')

    # The guided demo's four narrative subsection headings share the existing
    # editorial reading-desk treatment. Do not alter card hierarchy or links.
    subsection_metrics = """el => {
        const s=getComputedStyle(el);
        return [s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight,s.letterSpacing];
    }"""
    for width in (320,390,768,1280):
        page.set_viewport_size({'width':width,'height':900})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("(t) => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            page.goto(base+'catalog-review.html')
            reference=page.locator('main > section > h2').first.evaluate(subsection_metrics)
            page.goto(base+'demo.html')
            headings=page.locator('main > :is(.quick-intro,.site-info-callout) > h2')
            check(f'Demo {width}px {theme} shares editorial subsection typography',
                  headings.count()==4
                  and all(h.evaluate(subsection_metrics)==reference for h in headings.all())
                  and headings.evaluate_all("els=>els.map(e=>e.id)")==['opening','quick-heading','extended-heading','feedback']
                  and page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                  and page.evaluate('document.documentElement.dataset.theme')==theme)

    # Narrative supporting copy shares the existing reading measure and section
    # cadence. Keep the wide decision table and the demo's two route grids intact.
    narrative_metrics = """el => {
        const s = getComputedStyle(el);
        const p = el.querySelector('p:not(.eyebrow)');
        const ps = getComputedStyle(p);
        const h = getComputedStyle(el.querySelector('h2'));
        const probe = document.createElement('span');
        probe.style.cssText = 'position:absolute;visibility:hidden;width:70ch;font:' + ps.font;
        document.body.append(probe);
        const measure = probe.getBoundingClientRect().width;
        probe.remove();
        return {start:parseFloat(s.marginBlockStart),end:parseFloat(s.marginBlockEnd),
                headingTop:parseFloat(h.marginTop),measureOK:Math.abs(parseFloat(ps.maxWidth)-measure)<1,
                fits:p.getBoundingClientRect().width<=measure+1};
    }"""
    for width in (320,390,768,1280):
        page.set_viewport_size({'width':width,'height':900})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("(t) => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            expected = {'start':26 if width<=650 else 25,'end':0,'headingTop':0,'measureOK':True,'fits':True}
            page.goto(base+'catalog-review.html')
            reference=page.locator('main > section[aria-labelledby="decision-matrix-title"]')
            check(f'Review {width}px {theme} preserves shared narrative measure and scrollable matrix',
                  reference.evaluate(narrative_metrics)==expected
                  and page.locator('.matrix-wrap table').count()==2
                  and all(table.is_visible() for table in page.locator('.matrix-wrap table').all())
                  and reference.locator('.matrix-wrap table').count()==1)
            page.goto(base+'demo.html')
            routes=page.locator('main > .quick-intro')
            check(f'Demo {width}px {theme} shares narrative measure and section cadence',
                  routes.count()==2 and all(route.evaluate(narrative_metrics)==expected for route in routes.all())
                  and all(route.locator('p:not(.eyebrow)').evaluate("el => {const s=getComputedStyle(el);return [s.fontSize,s.lineHeight,s.marginBottom]}")==['15px','26.25px','0px'] for route in routes.all())
                  and page.locator('#quick-tour article').count()==4
                  and page.locator('#tour article').count()==6
                  and page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                  and page.evaluate('document.documentElement.dataset.theme')==theme)

    # Three standalone page families now adopt Discover's existing heading
    # component rather than copying its type rules into page-specific CSS.
    # Check computed typography and lack of horizontal clipping in both themes.
    heading_routes = (
        ('research.html', 'section.hero h1'),
        ('technologies.html', 'section.tech-hero h1'),
        ('playbooks.html', 'section.playbook-hero h1'),
        ('games.html', 'section.hero .discover-heading h1'),
        ('whats-new.html', 'main > header .discover-heading h1'),
    )
    for width, height in ((320, 700), (390, 844), (768, 900), (1280, 900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("(t) => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            baseline=page.locator('.discover-heading h1').evaluate(
                "el => ({family:getComputedStyle(el).fontFamily,weight:getComputedStyle(el).fontWeight})")
            for route, heading in heading_routes:
                page.goto(base+route)
                title=page.locator(heading)
                title.wait_for()
                actual=title.evaluate(
                    "el => ({family:getComputedStyle(el).fontFamily,weight:getComputedStyle(el).fontWeight})")
                check(f'{route} {width}px {theme} reuses Discover heading typography without clipping',
                      actual==baseline
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                      and page.evaluate('document.documentElement.dataset.theme')==theme)
                if width==1280 and theme=='light':
                    page.screenshot(path=str(out/f'heading-{route.replace(".html","")}-{width}-{theme}.png'))

    # Three remaining editorial/reference pages previously used independent h1
    # sizing; keep their first-paint hero typography aligned with Discover.
    # Browser engines serialize equivalent fallback font stacks differently;
    # compare the actual primary face (Georgia), exact weight/size/line-height,
    # rather than treating Georgia,serif and Georgia,Times,serif as different.
    editorial_titles = (
        ('about.html', 'header.hero .discover-heading h1'),
        ('hardware-review.html', 'header .discover-heading h1'),
        ('catalog-review.html', 'main > header .discover-heading h1'),
    )
    for width, height in ((320, 700), (390, 844), (768, 900), (1280, 900)):
        page.set_viewport_size({'width':width, 'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            baseline = page.locator('.discover-heading h1').evaluate(
                "el => {const s=getComputedStyle(el);return {face:s.fontFamily.split(',')[0].trim().replaceAll(String.fromCharCode(34),'').replaceAll(String.fromCharCode(39),'').toLowerCase(),weight:s.fontWeight,size:s.fontSize,lineHeight:s.lineHeight}}")
            for route, selector in editorial_titles:
                page.goto(base+route)
                title = page.locator(selector)
                title.wait_for()
                actual = title.evaluate(
                    "el => {const s=getComputedStyle(el);return {face:s.fontFamily.split(',')[0].trim().replaceAll(String.fromCharCode(34),'').replaceAll(String.fromCharCode(39),'').toLowerCase(),weight:s.fontWeight,size:s.fontSize,lineHeight:s.lineHeight}}")
                check(f'{route} {width}px {theme} editorial hero matches Discover and fits',
                      actual == baseline and title.is_visible()
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                      and page.evaluate('document.documentElement.dataset.theme') == theme)
                if (width,theme) in ((390,'dark'),(1280,'light')):
                    page.screenshot(path=str(out/f'editorial-heading-{route}-{width}-{theme}.png'))


    # Every migrated page uses one real SVG brand rather than waiting for
    # DOMContentLoaded to clone it or rendering a second dynamic logo.
    for width in (320, 390):
        page.set_viewport_size({'width':width,'height':844})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            for route in ('about.html','whats-new.html','research.html',
                          'technologies.html','playbooks.html',
                          'terms/index.html','technology/index.html'):
                page.goto(base+route)
                menu=page.locator('details.site-mobile-chrome__nav .site-mobile-chrome__menu')
                check(f'{route} {width}px {theme} drawer reuses one brand after hydration',
                      menu.locator('a.site-mobile-chrome__brand').count()==1
                      and menu.locator(':scope > a[href]').count()==8
                      and page.evaluate('document.documentElement.dataset.theme')==theme
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
                if width==390 and theme=='dark' and route in ('about.html','terms/index.html'):
                    page.locator('details.site-mobile-chrome__nav > summary').click()
                    page.screenshot(path=str(out/f'mobile-brand-{route.replace("/", "-")}-390-dark.png'))


    # The prior screenshots revealed iconless standalone desktop navigation
    # beside Discover's icon-led rail. Verify the SAME seven visible icons
    # on reference, editorial, news and Games pages in both saved themes.
    for width in (768, 1280):
        page.set_viewport_size({'width':width,'height':900})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            # Compare the actual primary icons, not the former standalone-only
            # 16px size. The unified rail uses Discover's 17px reference.
            # The wordmark and first navigation row must not jump between
            # the app sidebar and the native rail.
            brand_geometry = """(el) => {
                const brand = el.querySelector('.brand, .site-chrome__brand');
                const name = brand.lastElementChild;
                const first = el.querySelector('.site-chrome__links a');
                const rect = e => e.getBoundingClientRect();
                return {x:rect(name).x, y:rect(name).y, first:rect(first).y,
                        size:getComputedStyle(name).fontSize,
                        tracking:getComputedStyle(name.querySelector('small')).letterSpacing};
            }"""
            discover_brand = page.locator('#sidebar').evaluate(brand_geometry)
            # Compare the actual rail action rather than only its native class.
            rail_action_geometry = """el => {
                const r=el.getBoundingClientRect(), s=getComputedStyle(el);
                const icon=getComputedStyle(el,'::before');
                return {width:r.width,height:r.height,radius:s.borderRadius,
                        icon:icon.content,iconSize:icon.fontSize,
                        label:el.getAttribute('aria-label')};
            }"""
            discover_action = page.locator('#sidebar .sidebar-actions button')
            discover_action.wait_for()
            discover_action_style = discover_action.evaluate(rail_action_geometry)
            check(f'Discover {width}px {theme} shared rail appearance action is 44px',
                  discover_action_style['width']==44
                  and discover_action_style['height']==44
                  and discover_action_style['iconSize']=='17px'
                  and discover_action_style['label']=='Toggle color theme')
            discover_icon_sizes=page.locator('#navigation > .site-chrome__links > a.nav-link > svg').evaluate_all("""els => els.map(el => {
                const s=getComputedStyle(el);
                return [s.width,s.height];
            })""")
            check(f'Discover {width}px {theme} keeps native SVG primary icons',
                  page.locator('#navigation a.nav-link svg').count() >= 7
                  and len(discover_icon_sizes)==7
                  and all(size==['17px','17px'] for size in discover_icon_sizes))
            for route in ('about.html','whats-new.html','terms/index.html',
                          'technology/TECH-0216-pytorch.html','games.html'):
                page.goto(base+route)
                native_brand = page.locator('nav.site-chrome').evaluate(brand_geometry)
                native_action = page.locator('nav.site-chrome .sidebar-actions button')
                native_action.wait_for()
                check(f'{route} {width}px {theme} rail appearance action matches Discover',
                      native_action.count()==1
                      and native_action.evaluate(rail_action_geometry)==discover_action_style)
                check(f'{route} {width}px {theme} aligns desktop wordmark and first row with Discover',
                      all(abs(native_brand[key]-discover_brand[key]) <= 1
                          for key in ('x','y','first'))
                      and all(native_brand[key]==discover_brand[key]
                              for key in ('size','tracking')))
                icons=page.locator('.site-chrome .site-chrome__links a').evaluate_all("""els => els.map(a => {
                    const s=getComputedStyle(a,'::before');
                    return {width:s.width, height:s.height,
                            icon:s.webkitMaskImage||s.maskImage,
                            current:a.hasAttribute('aria-current')};
                })""")
                # A declared mask URL can still render a blank icon if its
                # external SVG lacks an XML namespace. Decode every real image.
                decoded=page.locator('.site-chrome .site-chrome__links a').evaluate_all("""async els => Promise.all(els.map(async a => {
                    const s=getComputedStyle(a,'::before');
                    const uri=(s.webkitMaskImage||s.maskImage).match(/data:image\\/svg\\+xml,[^")]+/)?.[0];
                    if(!uri)return false;
                    const img=new Image();img.src=uri;
                    try {await img.decode();return img.naturalWidth>0 && img.naturalHeight>0;}
                    catch {return false;}
                }))""")
                check(f'{route} {width}px {theme} shares seven rendered desktop SVG icons',
                      len(icons)==7 and all(decoded)
                      and all([icon['width'],icon['height']]==discover_icon_sizes[i]
                              and 'data:image/svg+xml,' in icon['icon']
                              for i,icon in enumerate(icons))
                      and sum(icon['current'] for icon in icons)<=1
                      and page.evaluate('document.documentElement.dataset.theme')==theme
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
                if width==1280 and theme=='light' and route in ('about.html','whats-new.html','terms/index.html'):
                    page.screenshot(path=str(out/f'rail-icons-{route.replace("/", "-")}.png'))
            if width==1280 and theme=='light':
                page.goto(base+'about.html')
                page.locator('.site-chrome .site-chrome__links a[href$="#/overview"]').click()
                check('shared desktop rail returns from About to actual Discover',
                      page.locator('.discover-heading h1').inner_text()=='Discover')

    # Compare actual editorial subsection type against the existing Discover
    # reading desk; navigation, reading widths and content remain untouched.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({'width': width, 'height': 900})
        for theme in ('light', 'dark'):
            page.goto(base)
            page.evaluate("(theme) => { localStorage.setItem('atlas.theme', theme); document.documentElement.dataset.theme = theme; }", theme)
            discover_type = page.locator('.reading-link h2').evaluate(
                "el => ({family:getComputedStyle(el).fontFamily,weight:getComputedStyle(el).fontWeight})")
            for route, selector in (
                ('about.html', '.term-shell > .profile-section > h2'),
                ('catalog-review.html', '.shell > main > section > h2'),
                ('hardware-review.html', '.review-shell > section > h2'),
                ('terms/MLD-0002-ablation-study.html', '.term-shell > .detail-block > h2'),
                ('technology/TECH-0216-pytorch.html', '.term-shell > .profile-section > h2'),
            ):
                page.goto(base + route)
                heading = page.locator(selector).first
                styling = heading.evaluate("""el => {
                    const s=getComputedStyle(el);
                    return {family:s.fontFamily,weight:s.fontWeight,size:parseFloat(s.fontSize),color:s.color};
                }""")
                check(f'{route} {width}px {theme} uses shared editorial section typography',
                      heading.is_visible() and styling['family'].lower().startswith('georgia')
                      and discover_type['family'].lower().startswith('georgia')
                      and styling['weight'] == discover_type['weight'] == '400'
                      and 21 <= styling['size'] <= 25.1
                      and page.evaluate('document.documentElement.dataset.theme') == theme
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
                if width == 1280 and theme == 'light' and route in ('about.html','catalog-review.html'):
                    page.screenshot(path=str(out / f'editorial-heading-{route}.png'),full_page=True)


    # One editorial reading frame is used across existing page families, while
    # the daily archive and playable Games retain their own content layouts.
    # Compare first-content position to Discover at real phone/tablet/desktop
    # sizes and verify that theme/navigation survive every page transition.
    reading_routes = (
        ('about.html', '.term-shell'),
        ('terms/MLD-0002-ablation-study.html', '.term-shell'),
        ('technology/TECH-0216-pytorch.html', '.term-shell'),
        ('technologies.html', '.tech-shell'),
        ('playbooks.html', '.playbook-shell'),
        ('hardware-review.html', '.review-shell'),
        ('catalog-review.html', '.shell:has(> .site-chrome.nav)'),
        ('research.html', '.shell:has(> .site-chrome.research-site-chrome)'),
    )
    for width, height in ((320,700),(390,844),(768,900),(1280,900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.locator('.discover-heading h1').wait_for()
            page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            discover_x = page.locator('.discover-heading h1').evaluate('el => el.getBoundingClientRect().left')
            page.screenshot(path=str(out/f'reading-frame-discover-{width}-{theme}.png'))
            for route, selector in reading_routes:
                response = page.goto(base+route, wait_until='load')
                check(f'{route} {width}px {theme} reading frame HTTP 200',
                      response is not None and response.status == 200)
                el = page.locator(selector).first
                metrics = el.evaluate("""el => {
                    const r=el.getBoundingClientRect(), s=getComputedStyle(el);
                    return {max:s.maxWidth,padding:parseFloat(s.paddingLeft),
                            contentLeft:r.left+parseFloat(s.paddingLeft)};
                }""")
                # Shared editorial desks deliberately use Discover's exact
                # 40/26px desktop/tablet gutter, not the legacy 24–36px clamp.
                # Retain frame width, origin, overflow and theme checks, and
                # measure the actual heading rather than only the outer shell.
                if width >= 651:
                    expected_gutter = 26 if width <= 1200 else 40
                    heading_x = page.locator('main h1').first.evaluate(
                        'el => el.getBoundingClientRect().left')
                    # Article mains own the gutter; only nested editorial
                    # mains must have zero extra padding.
                    inner_padding = (page.locator('main').first.evaluate(
                        'el => parseFloat(getComputedStyle(el).paddingLeft)')
                        if route in ('playbooks.html','technologies.html','research.html','catalog-review.html') else 0)
                    padding_ok = (abs(metrics['padding']-expected_gutter) <= 0.5 and
                                  abs(metrics['contentLeft']-discover_x) <= 2 and
                                  abs(heading_x-discover_x) <= 2 and
                                  abs(inner_padding) <= 0.5)
                    metrics['innerPadding'] = inner_padding
                    metrics['headingLeft'] = heading_x
                    metrics['expectedGutter'] = expected_gutter
                else:
                    padding_ok = 24 <= metrics['padding'] <= 36
                aligned = (width < 651 or
                           (metrics['max']=='1120px' and padding_ok and
                            abs(metrics['contentLeft']-discover_x) <= 16))
                # Preserve the exact failing frame as well as successful ones.
                if width >= 651 or width == 390:
                    page.screenshot(path=str(out/f'reading-frame-{route}-{width}-{theme}.png'))
                check(f'{route} {width}px {theme} shares Discover reading frame without overflow '
                      f'(Discover x={discover_x}, metrics={metrics})',
                      aligned and page.evaluate('document.documentElement.scrollWidth <= innerWidth') and
                      page.evaluate('document.documentElement.dataset.theme')==theme)


    # Narrower native desks retain their own caps but share the Discover
    # reading origin even when the available desktop workspace exceeds 1500px.
    wide_routes = tuple(route for route, _ in reading_routes) + (
        'whats-new.html', 'demo.html', 'games.html',
    )
    for width in (1536, 1920, 2560):
        page.set_viewport_size({'width':width,'height':900})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.locator('.discover-heading h1').wait_for()
            page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            discover_x = page.locator('.discover-heading h1').evaluate(
                'el => el.getBoundingClientRect().left')
            for route in wide_routes:
                response = page.goto(base+route, wait_until='load')
                heading_x = page.locator('main h1:visible').first.evaluate(
                    'el => el.getBoundingClientRect().left')
                check(f'{route} {width}px {theme} wide reading origin '
                      f'(Discover={discover_x}, actual={heading_x})',
                      response is not None and response.status == 200 and
                      abs(heading_x-discover_x)<=2 and
                      page.evaluate('document.documentElement.scrollWidth <= innerWidth') and
                      page.evaluate('document.documentElement.dataset.theme')==theme)
                foot = page.locator('footer').last
                footer_x = foot.evaluate('el => el.getBoundingClientRect().left')
                check(f'{route} {width}px {theme} footer shares reading origin '
                      f'(heading={heading_x}, footer={footer_x})',
                      abs(footer_x-heading_x)<=2)
                if width==1920:
                    page.screenshot(path=str(out/f'wide-frame-{route.replace("/", "-")}-{theme}.png'))

    # Cards from seven established page families should read as one workspace,
    # rather than alternating between independent white/cream panels and radii.
    # Use Discover's actual computed surface/border as the reference.
    card_routes = (
        ('about.html', '.term-shell > .profile-section'),
        ('terms/MLD-0002-ablation-study.html', '.term-shell > .detail-block'),
        ('technology/TECH-0216-pytorch.html', '.term-shell > .profile-section'),
        ('playbooks.html', '.playbook-shell .playbook'),
        ('technologies.html', '.tech-shell .tech-card'),
        ('catalog-review.html', '.shell:has(> .site-chrome.nav) article.card'),
        ('whats-new.html', '.shell:has(> .site-chrome.top) .panel'),
    )
    for width, height in ((320,700),(390,844),(768,900),(1280,900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.locator('.discovery-card').first.wait_for(state='visible')
            page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            discover_surface=page.locator('.discovery-card').first.evaluate("""el => {
                const s=getComputedStyle(el);
                return {background:s.backgroundColor,border:s.borderTopColor,
                        width:s.borderTopWidth,radius:s.borderTopLeftRadius};
            }""")
            # Compact cards now share the story body's responsive inline inset,
            # not the older long-form panel padding range. Keep the independent
            # numeric contract as well as the measured Discover comparison.
            expected_inset = 20 if width <= 520 else 13 if width <= 650 else 16 if width <= 1150 else 17
            discover_inset = page.locator('.story-body > h3').first.evaluate("""el => {
                const s=getComputedStyle(el.parentElement);
                return [parseFloat(s.paddingLeft),parseFloat(s.paddingRight)];
            }""")
            check(f'Discover {width}px {theme} responsive card inset {discover_inset}',
                  discover_inset == [expected_inset, expected_inset])
            compact_routes = ('playbooks.html', 'technologies.html', 'catalog-review.html')
            for route, selector in card_routes:
                page.goto(base+route)
                card=page.locator(selector).first
                card.wait_for(state='visible',timeout=15000)
                style=card.evaluate("""el => {
                    const s=getComputedStyle(el);
                    return {background:s.backgroundColor,border:s.borderTopColor,
                            width:s.borderTopWidth,radius:s.borderTopLeftRadius,
                            padding:parseFloat(s.paddingLeft),
                            paddingRight:parseFloat(s.paddingRight),borderStyle:s.borderTopStyle};
                }""")
                if route in compact_routes:
                    inset_ok = [style['padding'], style['paddingRight']] == discover_inset
                else:
                    inset_ok = 18 <= style['padding'] <= 24.1
                check(f'{route} {width}px {theme} shares Discover editorial card surface '
                      f'(inset={style["padding"]}/{style["paddingRight"]}, reference={discover_inset})',
                      style['background']==discover_surface['background']
                      and style['border']==discover_surface['border']
                      and style['width']==discover_surface['width']=='1px'
                      and style['radius']==discover_surface['radius']=='11px'
                      and style['borderStyle']=='solid'
                      and inset_ok
                      and page.evaluate('document.documentElement.dataset.theme')==theme
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
                if (width,theme) in ((1280,'light'),(390,'dark')) and route in ('about.html','playbooks.html','catalog-review.html','whats-new.html'):
                    page.screenshot(path=str(out/f'editorial-cards-{route}-{width}-{theme}.png'))


    # Compare the actual action rows with Discover in each theme and viewport.
    # The controls keep their native link/button semantics and existing labels.
    action_routes = (
        ('technologies.html', '.tech-card .card-actions'),
        ('research.html', '.cards .card-bottom'),
        ('whats-new.html', '#edition-content .item .links:has(a[target="_blank"])'),
        ('catalog-review.html', 'article.card .links.story-footer'),
    )
    action_style = """el => {
        const s=getComputedStyle(el), a=el.querySelector('a');
        return [s.display,s.justifyContent,s.alignItems,s.flexWrap,s.columnGap,
                s.paddingTop,s.borderTopWidth,s.borderTopColor,
                a ? getComputedStyle(a).fontWeight : null,
                a ? getComputedStyle(a).fontSize : null,
                a ? getComputedStyle(a).lineHeight : null,
                a ? getComputedStyle(a).whiteSpace : null];
    }"""
    for width, height in ((320,700),(390,844),(768,900),(1280,900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.locator('.story-footer a').first.wait_for(state='visible')
            page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            expected=page.locator('.story-footer').first.evaluate(action_style)
            check(f'Discover {width}px {theme} shared action frame',
                  expected[:7]==['flex','space-between','center','wrap','9px','12px','1px']
                  and expected[8:]==['600','14px','21px','normal'])
            for route, selector in action_routes:
                page.goto(base+route)
                row=page.locator(selector).first
                row.wait_for(state='visible',timeout=15000)
                actual=row.evaluate(action_style)
                # The archive retains its own reading palette, but uses the same
                # theme-aware divider token, layout, and link emphasis.
                same_frame = (actual[:7]==expected[:7] and actual[8:]==expected[8:]
                              and row.evaluate("""el => {
                                  const probe=document.createElement('span');
                                  probe.style.color='var(--line)';el.append(probe);
                                  const expectedColor=getComputedStyle(probe).color;
                                  probe.remove();
                                  return getComputedStyle(el).borderTopColor===expectedColor;
                              }""")) if route in ('whats-new.html','catalog-review.html') else actual==expected
                check(f'{route} {width}px {theme} shared action frame',
                      same_frame
                      and row.evaluate('el => el.scrollWidth <= el.clientWidth + 1')
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                      and page.evaluate('document.documentElement.dataset.theme')==theme)
                if route=='whats-new.html':
                    source=row.locator('a[target="_blank"]').first
                    check(f'{route} {width}px {theme} preserves source links',
                          source.get_attribute('href').startswith('https://')
                          and set(source.get_attribute('rel').split())=={'noopener','noreferrer'}
                          and source.get_attribute('aria-label').startswith('Original source for ')
                          and row.locator('button').count()==0)
                elif route=='catalog-review.html':
                    check(f'{route} {width}px {theme} retains all seven static evidence rows',
                          page.locator('article.card .links.story-footer').count()==7
                          and page.locator('article.card .links.story-footer a[href]').count()==21
                          and row.locator('button').count()==0)
                    first=row.locator('a').first
                    first.focus()
                    check(f'{route} {width}px {theme} shared evidence-link keyboard focus',
                          first.evaluate("el => document.activeElement===el && getComputedStyle(el).outlineStyle==='solid' && getComputedStyle(el).outlineOffset==='3px'"))
                else:
                    check(f'{route} {width}px {theme} preserves native action controls',
                          row.locator('a[href]').count()==1
                          and row.locator('button').count()==1)
                if (width,theme) in ((390,'light'),(1280,'dark')):
                    row.screenshot(path=str(out/f'card-actions-{route}-{width}-{theme}.png'))

                # The native record evidence disclosures share one accessible
                # action treatment. Research source links use the live palette.
                if route in ('technologies.html','research.html'):
                    if route=='technologies.html':
                        card=page.locator('.tech-card').first
                        card.locator(':scope > details > summary').click()
                        evidence=card.locator('details details > summary')
                    else:
                        row.locator('button').click()
                        evidence=page.locator('#detail #detail-body > details > summary')
                        source=page.locator('#detail .detail-block a').first
                        contrast=source.evaluate("""el => {
                            const luminance = color => {
                                const rgb=color.match(/[0-9.]+/g).slice(0,3).map(n=>Number(n)/255)
                                    .map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
                                return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;
                            };
                            const a=luminance(getComputedStyle(el).color);
                            const b=luminance(getComputedStyle(el.closest('.detail-block')).backgroundColor);
                            return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
                        }""")
                        check(f'Research {width}px {theme} original source contrast',contrast>=4.5)
                    evidence.focus()
                    evidence.press('Enter')
                    check(f'{route} {width}px {theme} shared evidence disclosure opens with keyboard',
                          evidence.evaluate("""el => {
                              const s=getComputedStyle(el);
                              return el.parentElement.open && document.activeElement===el
                                  && s.display==='list-item' && s.fontSize==='14px'
                                  && s.fontWeight==='600' && s.lineHeight==='21px'
                                  && el.getBoundingClientRect().height>=44
                                  && s.outlineStyle==='solid';
                          }""")
                          and evidence.locator('xpath=following-sibling::pre').is_visible())
                    evidence.press('Space')
                    check(f'{route} {width}px {theme} evidence disclosure closes with focus',
                          evidence.evaluate('el => !el.parentElement.open && document.activeElement===el'))


            # Playbooks reuse the action frame, not an artificial button in place
            # of their native summary. Preserve keyboard and expanded content.
            page.goto(base+'playbooks.html')
            row=page.locator('#playbook-results .playbook-disclosure').first
            row.wait_for(state='visible',timeout=15000)
            summary=row.locator('details > summary')
            details=row.locator('details')
            check(f'Playbooks {width}px {theme} shared disclosure frame',
                  row.evaluate(action_style)[:7]==expected[:7]
                  and row.evaluate("""el => {
                      const s=getComputedStyle(el), p=document.createElement('span');
                      p.style.color='var(--line)';el.append(p);
                      const c=getComputedStyle(p).color;p.remove();
                      return s.borderTopColor===c;
                  }""")
                  and summary.evaluate("el => getComputedStyle(el).display==='list-item' && getComputedStyle(el).fontWeight==='600'")
                  and page.evaluate('document.documentElement.dataset.theme')==theme)
            summary.focus()
            summary.press('Enter')
            check(f'Playbooks {width}px {theme} native disclosure opens and retains focus',
                  details.evaluate('el => el.open')
                  and summary.evaluate("el => document.activeElement===el && getComputedStyle(el).outlineStyle==='solid'")
                  and row.locator('a[href^="index.html#/technologies?record="]').first.is_visible()
                  and row.evaluate('el => el.scrollWidth <= el.clientWidth + 1')
                  and page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
            if (width,theme) in ((390,'light'),(1280,'dark')):
                row.screenshot(path=str(out/f'card-actions-playbooks-open-{width}-{theme}.png'))
            summary.press('Space')
            check(f'Playbooks {width}px {theme} native disclosure closes and retains focus',
                  not details.evaluate('el => el.open')
                  and summary.evaluate('el => document.activeElement===el'))
    page.goto(base+'playbooks.html#PB-01')
    page.locator('#PB-01 details[open]').wait_for(state='visible',timeout=15000)
    check('Playbooks deep link still opens native disclosure',
          page.locator('#PB-01 details').evaluate('el => el.open'))

    # A single real footer rhythm should carry across the standalone families.
    # Compare Discover's computed footer, not just class names or CSS text.
    # Section-specific copy and links remain intact and functional.
    def mobile_footer_matches_main(footer):
        return footer.evaluate("""el => {
            const m = document.querySelector('main'), s = getComputedStyle(m);
            const r = m.getBoundingClientRect(), f = el.getBoundingClientRect();
            return Math.abs(f.left - r.left - parseFloat(s.paddingLeft)) <= 2 &&
                   Math.abs(f.right - r.right + parseFloat(s.paddingRight)) <= 2;
        }""")

    footer_routes = (
        'about.html','whats-new.html','terms/index.html',
        'terms/MLD-0002-ablation-study.html','technologies.html',
        'technology/TECH-0216-pytorch.html','research.html',
        'playbooks.html','catalog-review.html','hardware-review.html',
        'games.html',
    )
    for width, height in ((320,700),(390,844),(768,900),(1280,900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.locator('.main-footer').wait_for(state='attached')
            page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            if width >= 651:
                heading_x = page.locator('.discover-heading h1').evaluate(
                    'el => el.getBoundingClientRect().left')
                footer_x = page.locator('.main-footer').evaluate(
                    'el => el.getBoundingClientRect().left')
                check(f'Discover {width}px {theme} footer aligns with heading',
                      abs(footer_x-heading_x)<=2)
            else:
                check(f'Discover {width}px {theme} footer shares both mobile reading edges',
                      mobile_footer_matches_main(page.locator('.main-footer')))
            reference=page.locator('.main-footer').evaluate("""el => {
                const s=getComputedStyle(el);
                return {border:s.borderTopWidth,padding:s.paddingTop,margin:s.marginTop,
                        font:s.fontSize,line:s.lineHeight,color:s.color,rule:s.borderTopColor};
            }""")
            for route in footer_routes:
                page.goto(base+route)
                foot=page.locator('footer').last
                foot.wait_for(state='attached',timeout=15000)
                values=foot.evaluate("""el => {
                    const s=getComputedStyle(el);
                    return {border:s.borderTopWidth,padding:s.paddingTop,margin:s.marginTop,
                            font:s.fontSize,line:s.lineHeight,color:s.color,rule:s.borderTopColor,
                            linkCount:el.querySelectorAll('a[href]').length,
                            width:el.getBoundingClientRect().width};
                }""")
                check(f'{route} {width}px {theme} shares Discover footer rhythm',
                      all(values[k]==reference[k] for k in ('border','padding','margin','font','line','color','rule'))
                      and values['border']=='1px' and values['linkCount'] >= (0 if route=='research.html' else 1)
                      and values['width']>0
                      and page.evaluate('document.documentElement.dataset.theme')==theme
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
                if width >= 651:
                    heading_x = page.locator('main h1:visible').first.evaluate(
                        'el => el.getBoundingClientRect().left')
                    footer_x = foot.evaluate('el => el.getBoundingClientRect().left')
                    check(f'{route} {width}px {theme} footer aligns with heading',
                          abs(footer_x-heading_x)<=2)
                else:
                    check(f'{route} {width}px {theme} footer shares both mobile reading edges',
                          mobile_footer_matches_main(foot))
                if (width,theme) in ((1280,'light'),(390,'dark')) and route in ('about.html','whats-new.html','games.html'):
                    foot.scroll_into_view_if_needed()
                    page.screenshot(path=str(out/f'shared-footer-{route}-{width}-{theme}.png'))


    # Shared cross-page search/filter fields: native controls, not fake search
    # decorations. Compare each page family at the same viewport and theme,
    # and exercise existing Reset behavior rather than merely checking CSS text.
    filter_routes = (
        ('technologies.html', '.tech-controls #tech-search', '#tech-reset'),
        ('playbooks.html', '.playbook-tools #search', '#reset'),
        ('research.html', '.controls #query', '#reset'),
        ('games.html', '.filters #query', '#reset-filters'),
        ('whats-new.html', '.search-controls #edition-search', '#reset-filters'),
    )
    for width, height in ((320,700),(390,844),(768,900),(1280,900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("(t) => localStorage.setItem('atlas.theme',t)",theme)
            for route, selector, reset_selector in filter_routes:
                page.goto(base+route)
                field=page.locator(selector).first
                field.wait_for(state='visible', timeout=20000)
                appearance=field.evaluate("""el => {
                    const style=getComputedStyle(el), rect=el.getBoundingClientRect();
                    return {height:rect.height, width:rect.width,
                      radius:style.borderTopLeftRadius, border:style.borderTopStyle,
                      font:style.fontSize, background:style.backgroundColor,
                      color:style.color, margin:style.marginTop};
                }""")
                expected_bg='rgb(34, 45, 39)' if theme=='dark' else 'rgb(255, 255, 255)'
                check(f'{route} {width}px {theme} shares native filter controls',
                      appearance['radius']=='7px' and appearance['border']=='solid'
                      and appearance['width']>0 and appearance['height'] >= (44 if width<=650 else 42)
                      and appearance['background']==expected_bg
                      and float(appearance['font'].replace('px','')) >= (16 if width<=650 else 13)
                      and page.evaluate('document.documentElement.dataset.theme')==theme
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
                if width==1280 and theme=='light' and route!='whats-new.html':
                    field.fill('atlas-qa-unfindable-term')
                    page.locator(reset_selector).click()
                    check(f'{route} original Reset clears search after filtering',
                          field.input_value()=='')
                if (width,theme) in ((1280,'light'),(390,'dark')):
                    field.scroll_into_view_if_needed()
                    page.screenshot(path=str(out/f'shared-filters-{route}-{width}-{theme}.png'))


    # The evidence callout is now the shared Discover-style component on Playbooks.
    # Keep the exact palette + >=7:1 contrast contract at phone and desktop widths;
    # do not preserve legacy tan/dark-green values in the visual assertion.
    for width, height in ((390,844),(1280,900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("(t) => localStorage.setItem('atlas.theme',t)",theme)
            for route, selector in (('technologies.html','.tech-warning'),
                                    ('playbooks.html','.playbook-note')):
                page.goto(base+route)
                card=page.locator(selector)
                card.wait_for(state='visible')
                contrast=card.evaluate("""el => {
                    const s=getComputedStyle(el);
                    const rgb=t => [...t.matchAll(/[0-9]+(?:\\.[0-9]+)?/g)].slice(0,3).map(v=>Number(v[0]));
                    const lum=values => values.reduce((sum,x,i) => {
                        const u=x/255, linear=u<=0.04045?u/12.92:((u+0.055)/1.055)**2.4;
                        return sum+linear*[0.2126,0.7152,0.0722][i];
                    },0);
                    const a=lum(rgb(s.color)), b=lum(rgb(s.backgroundColor));
                    return {ratio:(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05),
                            bg:s.backgroundColor,text:s.color};
                }""")
                check(f'{route} {width}px {theme} keeps scope note readable',
                      contrast['ratio']>=7
                      and contrast['bg']==('rgb(45, 64, 51)' if theme=='dark'
                                          else 'rgb(233, 238, 231)')
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
                if theme=='dark':
                    card.scroll_into_view_if_needed()
                    page.screenshot(path=str(out/f'scope-note-{route}-{width}-{theme}.png'))


    # Compare semantic information notices across actual rendered page families.
    # Research's old fixed light-gold background made dark-theme body text nearly
    # unreadable; the shared tokens must render consistently in both themes.
    info_notes=(
        ('research.html','.shell .notice'),
        ('catalog-review.html','.shell .notice'),
        ('hardware-review.html','.review-shell .review-callout'),
        ('terms/MLD-0002-ablation-study.html','.term-shell .notice'),
        ('technology/TECH-0216-pytorch.html','.term-shell .notice'),
    )
    for width,height in ((320,700),(390,844),(768,900),(1280,900)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'index.html#/overview')
            page.evaluate("(t) => localStorage.setItem('atlas.theme',t)",theme)
            for route,selector in info_notes:
                page.goto(base+route)
                note=page.locator(selector).first
                note.wait_for(state='visible',timeout=20000)
                computed=note.evaluate("""el=>{
                    const s=getComputedStyle(el), box=el.getBoundingClientRect();
                    const rgb=text=>[...text.matchAll(/[0-9]+/g)].slice(0,3).map(x=>Number(x[0]));
                    const lum=arr=>arr.reduce((v,c,i)=>{
                        const n=c/255,z=n<=.04045?n/12.92:((n+.055)/1.055)**2.4;
                        return v+z*[.2126,.7152,.0722][i]},0);
                    const a=lum(rgb(s.color)),b=lum(rgb(s.backgroundColor));
                    return {background:s.backgroundColor,
                            contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),
                            border:s.borderLeftWidth,width:box.width};
                }""")
                check(f'{route} {width}px {theme} shares readable information note',
                      computed['background']==('rgb(45, 64, 51)' if theme=='dark'
                                                else 'rgb(233, 238, 231)')
                      and computed['contrast']>=7
                      and computed['border']=='4px'
                      and computed['width']>0
                      and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
                if (width,theme) in ((390,'dark'),(1280,'light')) and route in ('research.html','catalog-review.html','hardware-review.html'):
                    note.scroll_into_view_if_needed()
                    page.screenshot(path=str(out/f'info-note-{route}-{width}-{theme}.png'))

    # Generated directory footnotes contain one longer search link. It must
    # wrap rather than widen the document after adopting the shared info panel.
    page.set_viewport_size({'width':320,'height':700})
    page.goto(base+'terms/index.html')
    check('concept directory remains within narrow mobile viewport',
          page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    page.goto(base+'technology/index.html')
    link=page.locator('.term-shell .notice a').first
    check('technology directory long note link wraps without mobile overflow',
          link.count()==1
          and link.evaluate("el=>getComputedStyle(el).whiteSpace")=='normal'
          and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))



    # The actual Discover input was only 12px on narrow phones, unlike the
    # 16px mobile search control elsewhere. Match the native frame without
    # replacing the real search form with a fake link.
    for width,height in ((320,700),(390,844)):
        page.set_viewport_size({'width':width,'height':height})
        for theme in ('light','dark'):
            page.goto(base+'about.html')
            page.evaluate("(t) => localStorage.setItem('atlas.theme',t)",theme)
            page.reload()
            search_link=page.locator('.site-mobile-chrome__search').first
            search_link.wait_for(state='visible')
            reference=search_link.evaluate("""el=>{
                const s=getComputedStyle(el),r=el.getBoundingClientRect();
                return {height:r.height,padding:s.paddingLeft,
                        border:s.borderTopWidth,radius:s.borderTopLeftRadius,
                        background:s.backgroundColor};
            }""")
            page.goto(base+'index.html#/overview')
            field=page.locator('#global-query')
            field.wait_for(state='visible')
            expect(page.locator('.topbar a.atlas-unstarted-search-link')).to_be_hidden()
            expect(page.locator('.topbar .global-search:visible')).to_have_count(1)
            live=page.locator('form#global-search').evaluate("""el=>{
                const s=getComputedStyle(el),r=el.getBoundingClientRect();
                const input=el.querySelector('input');
                return {height:r.height,padding:s.paddingLeft,
                        border:s.borderTopWidth,radius:s.borderTopLeftRadius,
                        background:s.backgroundColor,
                        inputFont:getComputedStyle(input).fontSize};
            }""")
            check(f'Discover and About share mobile search framing at {width}px {theme}',
                  live['height']>=44 and reference['height']>=44
                  and all(live[k]==reference[k] for k in ('padding','border','radius','background'))
                  and live['inputFont']=='16px'
                  and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            # Search is initialized asynchronously after the catalog verifies.
            # Wait for the existing ready marker, then exercise real submission;
            # merely finding the painted input does not prove it is hydrated.
            page.locator('#catalog-loading').wait_for(state='detached', timeout=20000)
            field.fill('reward hacking')
            field.press('Enter')
            page.wait_for_function("location.hash.startsWith('#/search')")
            check(f'Discover live search still submits at {width}px {theme}',
                  'reward' in page.evaluate('location.hash').lower()
                  and 'hacking' in page.evaluate('location.hash').lower())

    # Crossing from an open phone drawer to a desktop rail must restore visible
    # keyboard focus on every shared page family, without stale inert content.
    for theme in ('light', 'dark'):
        page.set_viewport_size({'width':390,'height':844})
        page.goto(base+'index.html#/overview')
        page.evaluate("(t)=>localStorage.setItem('atlas.theme',t)",theme)
        for route in ('index.html#/overview','about.html','whats-new.html',
                      'technology/TECH-0216-pytorch.html','games.html'):
            page.set_viewport_size({'width':390,'height':844})
            page.goto(base+route)
            drawer=page.locator('details.site-mobile-chrome__nav').first
            drawer.locator(':scope > summary').click()
            drawer.locator('.site-mobile-chrome__menu > a[href]').last.focus()
            check(f'{route} {theme} menu holds focus before viewport change',
                  drawer.evaluate('el=>el.open && el.contains(document.activeElement)'))
            if theme=='dark' and route in ('about.html','technology/TECH-0216-pytorch.html'):
                page.screenshot(path=str(out/f'drawer-before-resize-{route.split("/")[-1]}-390-dark.png'))
            page.set_viewport_size({'width':768,'height':900})
            page.wait_for_function("""() => {
                const drawer=document.querySelector('details.site-mobile-chrome__nav');
                return drawer && !drawer.open;
            }""")
            focus=page.evaluate("""() => {
                const selected=document.querySelector(
                    '.site-chrome__links a[aria-current], #navigation a[aria-current]');
                const main=document.querySelector('main');
                return {selected: selected?.textContent.trim() || null,
                        active: document.activeElement?.outerHTML.slice(0,160) || null,
                        activeMatch: !!selected && document.activeElement===selected,
                        visible: !!selected && getComputedStyle(selected).display!=='none' &&
                                 selected.getClientRects().length>0,
                        mainInert: !!main && main.inert,
                        overflow:document.documentElement.scrollWidth>innerWidth};
            }""")
            print('RESIZE-FOCUS',route,theme,json.dumps(focus),flush=True)
            check(f'{route} {theme} desktop rail restores visible keyboard focus',
                  focus['activeMatch'] and focus['visible'] and
                  not focus['mainInert'] and not focus['overflow'])
            if theme=='dark' and route in ('about.html','technology/TECH-0216-pytorch.html'):
                page.screenshot(path=str(out/f'drawer-after-resize-{route.split("/")[-1]}-768-dark.png'))

    # When desktop CSS hides its focused rail, Chromium blurs it before the
    # resize event. The shared helper must restore focus to a visible mobile
    # toggle rather than marooning keyboard users on the document body.
    for desktop_width in (768,1280):
        for theme in ('light','dark'):
            for route in ('index.html#/overview','about.html',
                          'technology/TECH-0216-pytorch.html'):
                page.set_viewport_size({'width':desktop_width,'height':900})
                page.goto(base+route)
                page.evaluate("""t => {
                    localStorage.setItem('atlas.theme',t);
                    document.documentElement.dataset.theme=t;
                }""",theme)
                rail=page.locator('#navigation a[aria-current="page"]') if route.startswith('index.html') else page.locator('.site-chrome__links a[aria-current]')
                rail.first.wait_for(state='visible')
                rail.first.focus()
                check(f'{route} {desktop_width}px {theme} rail is focused before shrink',
                      rail.first.evaluate('(el)=>document.activeElement===el'))
                page.set_viewport_size({'width':390,'height':844})
                page.wait_for_function("""() =>
                    document.activeElement === document.querySelector('details.site-mobile-chrome__nav > summary')""")
                toggle=page.locator('details.site-mobile-chrome__nav > summary').first
                check(f'{route} {desktop_width}->390px {theme} restores visible mobile toggle focus',
                      toggle.evaluate("""el => document.activeElement===el &&
                          el.getClientRects().length>0""")
                      and page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                      and page.evaluate('document.documentElement.dataset.theme')==theme)
                if desktop_width==1280 and theme=='dark':
                    page.screenshot(path=str(out/f'rail-to-mobile-{route.split("/")[-1]}-390-dark.png'))
                page.set_viewport_size({'width':320,'height':700})
                check(f'{route} 390->320px {theme} leaves mobile toggle focus undisturbed',
                      toggle.evaluate('el=>document.activeElement===el && el.getClientRects().length>0'))

    # A closed mobile drawer's toggle is still a focusable navigation control.
    # Desktop CSS hides it after rotation; focus must move to the visible rail
    # even if Chromium has already blurred the summary to <body>.
    for mobile_width, desktop_width in ((320,768),(390,1280)):
        for theme in ('light','dark'):
            for route in ('index.html#/overview','about.html',
                          'technology/TECH-0216-pytorch.html'):
                page.set_viewport_size({'width':mobile_width,'height':844})
                page.goto(base+route)
                page.evaluate("""t => {
                    localStorage.setItem('atlas.theme',t);
                    document.documentElement.dataset.theme=t;
                }""",theme)
                toggle=page.locator('details.site-mobile-chrome__nav > summary').first
                toggle.focus()
                check(f'{route} {mobile_width}px {theme} closed mobile toggle takes focus',
                      toggle.evaluate('el=>document.activeElement===el && el.getClientRects().length>0'))
                page.set_viewport_size({'width':desktop_width,'height':900})
                page.wait_for_function("""() => {
                    const rail=document.querySelector('.site-chrome__links a[aria-current]') ||
                        document.querySelector('#navigation a[aria-current]');
                    return !!rail && document.activeElement===rail;
                }""")
                check(f'{route} {mobile_width}->{desktop_width}px {theme} closed drawer focus handoff',
                      page.evaluate("""() => {
                          const rail=document.querySelector('.site-chrome__links a[aria-current]') ||
                              document.querySelector('#navigation a[aria-current]');
                          return !!rail && document.activeElement===rail &&
                              rail.getClientRects().length>0 &&
                              document.documentElement.scrollWidth<=innerWidth;
                      }"""))
                if mobile_width==390 and theme=='dark' and route=='about.html':
                    page.screenshot(path=str(out/'closed-mobile-to-desktop-about-1280-dark.png'))

    # Resizing while editing real content must not unexpectedly move focus.
    page.set_viewport_size({'width':768,'height':900})
    page.goto(base+'about.html')
    page.evaluate("""() => {
        const main=document.querySelector('main');
        main.setAttribute('tabindex','-1');
        main.focus();
    }""")
    page.set_viewport_size({'width':390,'height':844})
    check('responsive shrink does not steal focus from the main content',
          page.evaluate('document.activeElement===document.querySelector("main")'))

    # The existing guided-demo reference used its own wordmark/navigation and
    # forced light-theme cards. It now inherits the canonical Discover rail,
    # mobile menu/search and saved appearance without replacing tour links.
    page.set_viewport_size({'width':1280,'height':900})
    page.goto(base+'index.html#/overview')
    canonical=[s.strip() for s in page.locator('#navigation > .site-chrome__links > a.nav-link > span:first-of-type').all_text_contents()]
    for width in (320,390,768,1280):
        for theme in ('light','dark'):
            page.set_viewport_size({'width':width,'height':844})
            page.goto(base+'demo.html')
            page.evaluate('(theme)=>localStorage.setItem("atlas.theme",theme)',theme)
            page.reload()
            frame=page.evaluate("""() => ({
                desktop: [...document.querySelectorAll('.site-chrome__links a')].map(a=>a.textContent.trim()),
                activeDesktop: document.querySelector('.site-chrome a[aria-current]')?.textContent.trim(),
                activeMobile: document.querySelector('.site-mobile-chrome__menu a[aria-current]')?.textContent.trim(),
                pageLabel: document.querySelector('.site-mobile-chrome')?.dataset.pageLabel,
                theme: document.documentElement.dataset.theme,
                card: getComputedStyle(document.querySelector('#quick-tour article')).backgroundColor,
                body: getComputedStyle(document.body).backgroundColor,
                menuVisible: !!document.querySelector('.site-mobile-chrome__nav > summary')?.getClientRects().length,
                railVisible: !!document.querySelector('.site-chrome')?.getClientRects().length,
                overflow: document.documentElement.scrollWidth>innerWidth
            })""")
            check(f'guided demo {width}px {theme} reuses Discover primary navigation',
                  frame['desktop']==canonical and frame['activeDesktop']=='Guided professor demo'
                  and frame['activeMobile']=='Guided professor demo' and frame['pageLabel']=='Guided demo'
                  and frame['theme']==theme and frame['menuVisible']==(width<=650)
                  and frame['railVisible']==(width>650) and not frame['overflow'])
            check(f'guided demo {width}px {theme} honors saved theme on real content',
                  frame['card']!=frame['body'])
            # The ten steps are subordinate to the two route headings, not peers.
            # Compare actual shared Discover card typography, without shrinking the
            # presentation-specific body copy or losing its action destinations.
            titles=page.locator('article.story-body > h3')
            check(f'guided demo {width}px {theme} uses nested shared card headings',
                  titles.count()==10 and page.locator('#quick-tour article h2, #tour article h2').count()==0
                  and page.locator('#quick-heading, #extended-heading').count()==2
                  and page.locator('article.story-body > .story-kicker').count()==10)
            check(f'guided demo {width}px {theme} shared titles and readable presentation copy',
                  titles.evaluate_all("""els => els.every(el => {
                    const title=getComputedStyle(el), body=getComputedStyle(el.nextElementSibling);
                    const detail=getComputedStyle(el.nextElementSibling.nextElementSibling);
                    return title.fontFamily.includes('Georgia') && title.fontWeight==='400' &&
                           body.fontSize==='16px' && body.lineHeight==='26.4px' &&
                           detail.fontSize==='16px' && detail.lineHeight==='26.4px' &&
                           el.scrollWidth<=el.clientWidth+1;
                  })"""))
            rows=page.locator('.demo-actions.story-footer')
            first=rows.first
            # Keep the original frame/count/overflow contract. Report each
            # measured row to make font-dependent failures actionable in CI.
            measured = rows.evaluate_all("""els => els.map(el => ({
                row: [el.clientWidth, el.scrollWidth],
                links: [...el.querySelectorAll('a[href]')].map(a => {
                    const s=getComputedStyle(a);
                    return {href:a.getAttribute('href'), whitespace:s.whiteSpace,
                            font:s.fontSize, client:a.clientWidth, scroll:a.scrollWidth};
                })
            }))""")
            first_style=first.evaluate(action_style)
            print('GUIDED-DEMO-ACTIONS', width, theme, json.dumps({
                'style':first_style,'rows':measured
            }), flush=True)
            check(f'guided demo {width}px {theme} shares native card action frame',
                  rows.count()==10 and rows.locator('a[href]').count()==12
                  and first_style[:7]==['flex','space-between','center','wrap','9px','12px','1px']
                  and first_style[8]=='600'
                  and all(r['row'][1]<=r['row'][0]+1 for r in measured))
            check(f'guided demo {width}px {theme} native action links remain readable and wrap',
                  all(a['whitespace']=='normal' and a['font']=='14px'
                      and a['scroll']<=a['client']+1
                      for r in measured for a in r['links']))
            link=first.locator('a').first
            link.focus()
            check(f'guided demo {width}px {theme} shared keyboard focus',
                  link.evaluate("el => document.activeElement===el && getComputedStyle(el).outlineStyle==='solid' && getComputedStyle(el).outlineOffset==='3px'"))
            link.press('Enter')
            page.wait_for_url('**/terms/MLD-0691-machine-learning.html')
            page.goto(base+'demo.html')
            if (width==390 and theme=='dark') or (width==1280 and theme=='light'):
                page.screenshot(path=str(out/f'guided-demo-{width}-{theme}.png'))
            if width<=650:
                page.locator('#demo-mobile-nav > summary').click()
                page.locator('#demo-mobile-nav .site-mobile-chrome__menu > a:not(.site-mobile-chrome__brand)[href="index.html#/overview"]').click()
            else:
                page.locator('.demo-site-chrome .site-chrome__links a[href="index.html#/overview"]').click()
            page.wait_for_url('**/index.html#/overview')
            check(f'guided demo {width}px {theme} navigates into Discover',
                  page.evaluate('document.documentElement.dataset.theme')==theme)
            page.go_back()
            check(f'guided demo {width}px {theme} browser Back keeps page identity',
                  page.locator('.site-mobile-chrome').get_attribute('data-page-label')=='Guided demo'
                  and page.evaluate('document.documentElement.dataset.theme')==theme)

    # Discover-derived display heading shared across existing article families.
    # Check computed styles at 320, 390, tablet and desktop in both themes.
    for width in (320,390,768,1280):
        for theme in ('light','dark'):
            page.set_viewport_size({'width':width,'height':844 if width<=650 else 900})
            page.goto(base+'index.html#/overview')
            page.evaluate("t => {localStorage.setItem('atlas.theme',t);document.documentElement.dataset.theme=t}",theme)
            type_metrics = """el => {
                const s=getComputedStyle(el);
                return {face:s.fontFamily.split(',')[0].trim().replaceAll(String.fromCharCode(34),'').replaceAll(String.fromCharCode(39),'').toLowerCase(),
                        weight:s.fontWeight,size:s.fontSize,lineHeight:s.lineHeight,spacing:s.letterSpacing};
            }"""
            baseline = page.locator('.discover-heading h1').evaluate(type_metrics)
            for route, selector in (
                ('terms/index.html','.term-shell > .hero h1'),
                ('technology/index.html','.term-shell > .hero h1'),
                ('terms/MLD-0002-ablation-study.html','.term-shell > .hero h1'),
                ('technology/TECH-0216-pytorch.html','.term-shell > .hero h1'),
            ):
                page.goto(base+route)
                page.evaluate('(t)=>localStorage.setItem("atlas.theme",t)',theme)
                page.reload()
                title=page.locator(selector)
                title.wait_for()
                actual=title.evaluate(type_metrics)
                check(f'{route} {width}px {theme} matches shared Discover headline {actual} vs {baseline}',
                      actual==baseline and actual['face']=='georgia' and actual['weight']=='400'
                      and 36<=float(actual['size'].removesuffix('px'))<=56.1
                      and page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
                      and page.evaluate('document.documentElement.dataset.theme')==theme)
                if width in (390,1280) and theme=='dark' and route in (
                    'terms/index.html','technology/index.html','terms/MLD-0002-ablation-study.html'):
                    page.screenshot(path=str(out/f'coherent-heading-{route.replace("/", "-")}-{width}-dark.png'))

    # Reference detail pages used to show only the generic parent section
    # in the shared 78px topbar. They now identify the actual detail while
    # preserving the seven navigation links and correct selected parent.
    for width in (320,390,768,1280):
        for theme in ('light','dark'):
            page.set_viewport_size({'width':width,'height':844 if width<651 else 900})
            for route,title,parent in (
                ('terms/MLD-0691-machine-learning.html','Machine learning','Concept dictionary'),
                ('technology/TECH-0216-pytorch.html','PyTorch','Technology profiles')
            ):
                page.goto(base+route)
                page.evaluate('(t) => localStorage.setItem("atlas.theme",t)',theme)
                page.reload()
                # Both generated detail families now enhance the *same* native
                # header to a sibling of main. Do not target the legacy nested
                # concept rail: it would conceal a real landmark regression.
                header_selector = 'body > .site-mobile-chrome'
                page.wait_for_function("""params =>
                    document.querySelector(params.selector)?.dataset.pageLabel===params.title
                """,arg={'selector':header_selector,'title':title})
                check(f'{route} {width}px {theme} shared workspace identifies its detail page',
                      page.locator('.site-mobile-chrome').get_attribute('data-page-label')==title
                      and page.locator('.site-chrome__links a').count()==7
                      and page.locator('.site-chrome__links a[aria-current]').inner_text()==parent
                      and page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                      and page.evaluate('document.documentElement.dataset.theme')==theme
                      and page.locator('body > .site-mobile-chrome > .site-mobile-chrome__title').count()==1
                      and page.locator('body > .site-mobile-chrome > .site-mobile-chrome__title').inner_text()==title
                      and page.locator('body > .site-mobile-chrome > .site-mobile-chrome__title').is_visible()==(width>650))
                if width==1280:
                    check(f'{route} {theme} desktop workspace title renders actual detail',
                          page.locator('body > .site-mobile-chrome').evaluate(
                            """el => getComputedStyle(el,'::before').display==='none' &&
                               el.querySelector(':scope > .site-mobile-chrome__title')?.textContent.trim()===el.dataset.pageLabel"""))
                if width==1280 and theme=='dark':
                    page.screenshot(path=str(out/f'reference-title-{title.lower().replace(" ","-")}-1280-dark.png'))

    # All enhanced reference families keep one shared nav outside <main>.
    # Generated concept details still have a native script-free nested fallback.
    # Skip must reach the article without tabbing through the seven primary links.
    for width in (320,390,768,1280):
        for theme in ('light','dark'):
            page.set_viewport_size({'width':width,'height':844 if width<=650 else 900})
            for route in ('terms/index.html','technology/index.html',
                          'terms/MLD-0691-machine-learning.html',
                          'technology/TECH-0216-pytorch.html'):
                page.goto(base+route)
                page.evaluate('(t)=>localStorage.setItem("atlas.theme",t)',theme)
                page.reload()
                check(f'{route} {width}px {theme} has one real article skip target',
                      page.evaluate("""() => {
                          const hero=document.querySelector('main.term-shell > header.hero#main');
                          return !!hero && hero.tabIndex===-1 &&
                            !document.querySelector('main.term-shell').hasAttribute('id') &&
                            document.querySelectorAll('#main').length===1 &&
                            document.querySelectorAll('.site-chrome__links a').length===7 &&
                            document.documentElement.scrollWidth<=innerWidth;
                      }"""))
                page.locator('a.skip').focus()
                page.keyboard.press('Enter')
                check(f'{route} {width}px {theme} skip moves keyboard focus after the rail',
                      page.evaluate("""() => location.hash==='#main' &&
                          document.activeElement===document.querySelector('main.term-shell > header.hero')"""))
                page.keyboard.press('Tab')
                check(f'{route} {width}px {theme} next Tab remains in article',
                      page.evaluate("""() => !!document.activeElement.closest('main.term-shell') &&
                          !document.activeElement.closest('.site-chrome,.site-mobile-chrome')"""))
                if width==390 and theme=='dark' and route=='technology/TECH-0216-pytorch.html':
                    page.screenshot(path=str(out/'reference-skip-pytorch-390-dark.png'))
    page.goto(base+'terms/MLD-0691-machine-learning.html#main')
    check('direct legacy reference #main bookmarks reach the article after hydration',
          page.evaluate("""() => document.activeElement===document.querySelector('main.term-shell > header.hero#main')"""))

    # Deep links were previously covered by the 78px fixed workspace bar
    # on standalone reference/editorial pages, although the page was reachable.
    # Use the native scroll container, not custom per-page click handlers.
    for width in (320,390,768,1280):
        for theme in ('light','dark'):
            page.set_viewport_size({'width':width,'height':844 if width<=650 else 900})
            page.goto(base+'catalog-review.html#terms')
            page.evaluate('(t)=>localStorage.setItem("atlas.theme",t)',theme)
            page.reload()
            page.locator('#terms').evaluate(
                "el=>el.scrollIntoView({block:'start',behavior:'instant'})")
            position = page.evaluate("""() => ({
                top:document.querySelector('#terms').getBoundingClientRect().top,
                pad:getComputedStyle(document.documentElement).scrollPaddingTop,
                overflow:document.documentElement.scrollWidth>innerWidth,
                theme:document.documentElement.dataset.theme
            })""")
            check(f'catalog review {width}px {theme} deep link remains responsive',
                  not position['overflow'] and position['theme']==theme)
            if width<=650:
                check(f'catalog review {width}px {theme} anchor clears sticky mobile header',
                      position['pad']=='80px' and
                      77<=position['top']<=105)
            if width>650:
                check(f'catalog review {width}px {theme} anchor clears desktop workspace bar',
                      position['pad']=='96px' and
                      77<=position['top']<=101)
                page.goto(base+'technology/TECH-0216-pytorch.html#main')
                hero=page.locator('main.term-shell > header.hero#main')
                hero.evaluate("el=>el.scrollIntoView({block:'start',behavior:'instant'})")
                top=hero.evaluate('el=>el.getBoundingClientRect().top')
                check(f'generated PyTorch {width}px {theme} anchor has one shared header offset',
                      77<=top<=103)

    # The identical shared menu becomes a real modal drawer only with JS,
    # when Escape, focus trapping and inert isolation are available.
    for width in (320, 390):
        page.set_viewport_size({'width':width,'height':844})
        for theme in ('light','dark'):
            for route in ('about.html','terms/MLD-0691-machine-learning.html',
                          'technology/TECH-0216-pytorch.html'):
                page.goto(base+route)
                page.evaluate('(t)=>localStorage.setItem("atlas.theme",t)',theme)
                page.reload()
                page.locator('details.site-mobile-chrome__nav > summary').click()
                enhanced = page.locator('details.site-mobile-chrome__nav .site-mobile-chrome__menu').evaluate("""el => ({
                    position:getComputedStyle(el).position,
                    overflow:getComputedStyle(document.body).overflow,
                    rootOverflow:getComputedStyle(document.documentElement).overflow,
                    enhanced:document.documentElement.classList.contains('atlas-enhanced')
                })""")
                check(f'{route} {width}px {theme} JS-enhanced menu is modal',
                      enhanced['position']=='fixed' and enhanced['overflow']=='hidden'
                      and enhanced['rootOverflow']=='hidden' and enhanced['enhanced'])
                if width==390 and theme=='dark' and route in ('about.html',
                                                               'technology/TECH-0216-pytorch.html'):
                    page.screenshot(path=str(out / f'enhanced-menu-{route.replace("/", "-")}-390-dark.png'))
                page.keyboard.press('Escape')
                check(f'{route} {width}px {theme} Escape restores the page',
                      page.locator('details.site-mobile-chrome__nav[open]').count()==0
                      and page.evaluate("getComputedStyle(document.documentElement).overflow != 'hidden'"))


    # Existing page families must feel like the same reading desk while their
    # cards keep their own content, links and interactive controls. Compare
    # rendered editorial card headings in two independent page templates.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({'width': width, 'height': 844 if width <= 650 else 900})
        for theme in ('light', 'dark'):
            title_baseline = None
            for route, selector in (
                    ('index.html', '.story-body > h3'),
                    ('catalog-review.html', 'article.card > h3'),
                    ('playbooks.html', '.playbook > h2'),
                    ('technologies.html', '.tech-card > h2'),
                    ('research.html', '.cards > .card > h2'),
                    ('whats-new.html?date=2026-11-27&revision=1', '#edition-content .item > h3')):
                page.goto(base + route)
                page.evaluate('(t) => localStorage.setItem("atlas.theme", t)', theme)
                page.reload()
                headline = page.locator(selector).first
                headline.wait_for(state='visible', timeout=10000)
                result = headline.evaluate("""el => ({
                    family:getComputedStyle(el).fontFamily,
                    color:getComputedStyle(el).color,
                    bodyColor:getComputedStyle(document.body).color,
                    overflow:document.documentElement.scrollWidth > innerWidth
                })""")
                title_type = headline.evaluate("""el => {
                    const s = getComputedStyle(el);
                    return [s.fontFamily, s.fontSize, s.fontWeight, s.lineHeight, s.letterSpacing];
                }""")
                if route == 'index.html':
                    title_baseline = title_type
                expected_size = {320:'25px', 390:'27px', 768:'22px', 1280:'21px'}[width]
                check(f'{route} {width}px {theme} matches Discover responsive card title scale',
                      title_type == title_baseline and title_type[1] == expected_size
                      and 'Georgia' in title_type[0] and title_type[2] == '400'
                      and not result['overflow'])
                if route not in ('catalog-review.html', 'playbooks.html'):
                    continue
                check(f'{route} {width}px {theme} shares editorial card typography',
                      'Georgia' in result['family'] and
                      result['color'] == result['bodyColor'] and
                      not result['overflow'])
                # Discover highlights a card on pointer hover. The shared
                # editorial surfaces now expose the same border response
                # and keep it while a real link inside holds keyboard focus.
                card = headline.locator('xpath=..')
                page.mouse.move(1, 1)
                neutral = card.evaluate('el => getComputedStyle(el).borderColor')
                card.hover()
                hovered = card.evaluate('el => getComputedStyle(el).borderColor')
                check(f'{route} {width}px {theme} shared card exposes hover',
                      neutral != hovered)
                link = card.locator('a[href]').first
                if link.count():
                    page.mouse.move(1, 1)
                    link.focus()
                    focused = card.evaluate('el => getComputedStyle(el).borderColor')
                    check(f'{route} {width}px {theme} card retains visible keyboard focus',
                          focused == hovered)
                if width == 390 and theme == 'dark':
                    page.screenshot(path=str(out / f'editorial-card-{route}-390-dark.png'))


    # Observe the same shared-script requests in BOTH mobile regression loops.
    # The frame loop runs first, and used to fail before the More diagnostics
    # could attach. Keep the original failure; never retry to pass.
    chrome_events = []
    chrome_phase = 'initial'
    def chrome_request_failed(request):
        if request.url.split('?')[0].endswith('/site-theme.js'):
            chrome_events.append({'phase':chrome_phase,'event':'requestfailed',
                                  'url':request.url,'failure':request.failure})
    def chrome_response(response):
        if response.url.split('?')[0].endswith('/site-theme.js'):
            chrome_events.append({'phase':chrome_phase,'event':'response','url':response.url,
                                  'status':response.status,
                                  'contentType':response.headers.get('content-type'),
                                  'cacheStatus':response.headers.get('cf-cache-status')})
    def chrome_page_error(error):
        chrome_events.append({'phase':chrome_phase,'event':'pageerror','message':str(error)})
    def chrome_console(message):
        if message.type == 'error':
            chrome_events.append({'phase':chrome_phase,'event':'consoleerror','message':message.text})
    page.on('requestfailed', chrome_request_failed)
    page.on('response', chrome_response)
    page.on('pageerror', chrome_page_error)
    page.on('console', chrome_console)

    # Discover is the source for the shared 68px mobile menu/search bar.
    # Measure actual rendered frames while crossing distinct site families,
    # not just checking duplicated CSS declarations or one page alone.
    for width in (320, 390):
        page.set_viewport_size({'width':width,'height':844})
        for theme in ('light', 'dark'):
            baseline=None
            discover_reading_x=None
            for route, selector in (
                ('index.html','.topbar'),
                ('terms/index.html','.site-mobile-chrome'),
                ('technology/index.html','.site-mobile-chrome'),
                ('whats-new.html','.site-mobile-chrome'),
                ('playbooks.html','.site-mobile-chrome'),
                ('research.html','.site-mobile-chrome'),
                ('about.html','.site-mobile-chrome'),
                ('games.html','.games-header__inner'),
            ):
                chrome_events.clear()
                chrome_phase = 'frame-initial'
                page.goto(base+route)
                page.evaluate('(t)=>localStorage.setItem("atlas.theme",t)',theme)
                chrome_phase = 'frame-reload'
                page.reload()
                box=page.locator(selector).first
                box.wait_for(state='visible',timeout=10000)
                metrics=box.evaluate("""el=>({
                    height:el.getBoundingClientRect().height,
                    overflow:document.documentElement.scrollWidth>innerWidth,
                    theme:document.documentElement.dataset.theme
                })""")
                if baseline is None: baseline=metrics['height']
                if route == 'index.html':
                    discover_reading_x = page.locator('.discover-heading h1:visible').first.evaluate(
                        'el => el.getBoundingClientRect().left')
                elif route == 'whats-new.html':
                    archive_reading_x = page.locator('main > header .discover-heading h1').evaluate(
                        'el => el.getBoundingClientRect().left')
                    nav_frame = box.bounding_box()
                    check(f'{route} {width}px {theme} shares Discover mobile reading gutter',
                          discover_reading_x is not None and
                          abs(archive_reading_x-discover_reading_x)<=2.5 and
                          abs(nav_frame['x'])<=2.5 and abs(nav_frame['width']-width)<=2.5)
                frame_ok = (abs(metrics['height']-baseline)<=2.5 and
                            not metrics['overflow'] and metrics['theme']==theme)
                if not frame_ok:
                    try:
                        capture_mobile_frame_failure(page, box, out, route, width, theme, baseline, metrics, chrome_events)
                    except Exception as diagnostic_error:
                        print('MOBILE FRAME DIAGNOSTIC ERROR',repr(diagnostic_error),flush=True)
                check(f'{route} {width}px {theme} shared mobile header frame', frame_ok)
                if width==390 and theme=='dark' and route in ('index.html','whats-new.html','terms/index.html','games.html'):
                    page.screenshot(path=str(out / f'mobile-frame-{route.replace("/", "-")}-390-dark.png'))

    # One real, shared enhanced More disclosure across Discover, native news,
    # Research, Games and references. Its background is the dark sidebar in
    # BOTH themes: matching light-theme body ink here was nearly invisible.
    # Capture the first failing state, including the script's network outcome;
    # never wait or retry merely to make a broken drawer appear healthy.
    for width in (320, 390):
        page.set_viewport_size({'width':width,'height':844})
        for theme in ('light', 'dark'):
            for route in ('index.html', 'whats-new.html', 'research.html',
                          'terms/index.html', 'games.html'):
                chrome_events.clear()
                chrome_phase = 'more-initial'
                page.goto(base + route)
                page.evaluate('(value) => localStorage.setItem("atlas.theme", value)', theme)
                chrome_phase = 'more-reload'
                page.reload()
                # Count the unsliced locators: .first.count() cannot detect duplicates.
                # A duplicate drawer or an orphaned More is a real navigation failure.
                label = f'{route} {width}px {theme}'
                drawer = page.locator('details.site-mobile-chrome__nav')
                check(label + ' one shared mobile navigation drawer', drawer.count() == 1)
                toggle = drawer.locator(':scope > summary')
                check(label + ' one native drawer toggle', toggle.count() == 1)
                toggle.click()
                more = page.locator('details.site-mobile-chrome__more')
                # Take both counts atomically so the failure reports which
                # invariant actually broke, without a second settled sample.
                more_state = page.evaluate("""() => {
                    const root = document.documentElement;
                    const themeScripts = Array.from(document.scripts).filter(s =>
                        /(?:^|\\/)site-theme\\.js(?:[?#]|$)/.test(s.src));
                    return {
                        disclosureCount: document.querySelectorAll('details.site-mobile-chrome__more').length,
                        enhancedCount: document.querySelectorAll('html.atlas-enhanced').length,
                        drawerCount: document.querySelectorAll('details.site-mobile-chrome__nav').length,
                        openDrawerCount: document.querySelectorAll('details.site-mobile-chrome__nav[open]').length,
                        readyState: document.readyState, rootClasses: root.className,
                        theme: root.dataset.theme || null,
                        scripts: themeScripts.map(s => ({src:s.src, defer:s.defer, async:s.async})),
                        resources: performance.getEntriesByType('resource').filter(e =>
                            themeScripts.some(s => s.src === e.name)).map(e => ({
                                name:e.name, duration:e.duration, transferSize:e.transferSize,
                                responseStatus:e.responseStatus ?? null, decodedBodySize:e.decodedBodySize
                            }))
                    };
                }""")
                if more_state['disclosureCount'] != 1 or more_state['enhancedCount'] != 1:
                    failure = {'route':route,'url':page.url,'width':width,'theme':theme,
                               'state':more_state,'events':list(chrome_events)}
                    stem = f'mobile-more-failure-{route.replace("/", "-")}-{width}-{theme}'
                    print('MOBILE MORE FAILURE',json.dumps(failure),flush=True)
                    (out / (stem + '.json')).write_text(json.dumps(failure,indent=2))
                    try:
                        page.screenshot(path=str(out / (stem + '.png')))
                    except Exception as diagnostic_error:
                        print('MOBILE MORE SCREENSHOT ERROR',repr(diagnostic_error),flush=True)
                check(label + ' exactly one shared More disclosure',
                      more_state['disclosureCount'] == 1)
                check(label + ' shared navigation enhancement initialized',
                      more_state['enhancedCount'] == 1)
                # Synchronize on actual visibility after opening the drawer, not
                # a fixed delay or a retry that could hide a duplicate element.
                more.wait_for(state='visible', timeout=5000)
                check(label + ' More is inside the opened drawer',
                      drawer.evaluate('el => el.open') and
                      drawer.locator('details.site-mobile-chrome__more').count() == 1 and
                      more.is_visible())
                summary = more.locator(':scope > summary')
                check(label + ' one visible native More toggle',
                      summary.count() == 1 and summary.is_visible())
                result = summary.evaluate("""el => {
                    const menu = el.closest('.site-mobile-chrome__menu');
                    const color = getComputedStyle(el).color;
                    const background = getComputedStyle(el).backgroundColor;
                    const rail = getComputedStyle(menu).backgroundColor;
                    const lum = value => {
                        const parts = value.match(/[\\d.]+/g).slice(0,3).map(Number);
                        const channels = parts.map(x => {
                            const c=x/255;
                            return c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
                        });
                        return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
                    };
                    const contrast = (a,b) => {
                        const x=lum(a), y=lum(b);
                        return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
                    };
                    const surface = background === 'rgba(0, 0, 0, 0)' ? rail : background;
                    return {contrast:contrast(color,surface), color, surface};
                }""")
                check(f'{route} {width}px {theme} More label meets WCAG AA',
                      result['contrast'] >= 4.5)
                if width == 390 and route == 'research.html':
                    page.screenshot(path=str(out / f'enhanced-more-research-{theme}.png'))

    page.remove_listener('requestfailed', chrome_request_failed)
    page.remove_listener('response', chrome_response)
    page.remove_listener('pageerror', chrome_page_error)
    page.remove_listener('console', chrome_console)

    # One footer frame across Discover, dated news, reference directories and
    # Games. Verify the actual computed layout with scripts unavailable: static
    # policy/evidence links must work without a hydration-only replacement.
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({'width':width,'height':844 if width <= 650 else 900})
        for theme in ('light', 'dark'):
            page.emulate_media(color_scheme=theme)
            for route in ('index.html', 'whats-new.html', 'catalog-review.html', 'about.html', 'research.html',
                          'demo.html', 'playbooks.html', 'technologies.html', 'terms/index.html',
                          'technology/index.html', 'games.html', 'hardware-review.html',
                          'terms/MLD-0001-a-b-test.html', 'terms/MLD-0470-goodhart-s-law.html',
                          'technology/TECH-0303-tohoku-aisin-16-nm-stt-mram-edge-ai-soc.html'):
                page.goto(base + route)
                page.evaluate('(value) => document.documentElement.dataset.theme = value', theme)
                footer=page.locator('footer').last
                footer.wait_for(state='attached', timeout=10000)
                frame=footer.evaluate("""el => ({
                    display:getComputedStyle(el).display,
                    border:getComputedStyle(el).borderTopStyle,
                    overflow:document.documentElement.scrollWidth > innerWidth,
                    globalLandmark:!el.closest('main'),
                    noteGroups:el.querySelectorAll(':scope > .site-chrome__footer-note').length,
                    linkGroups:el.querySelectorAll(':scope > .site-chrome__footer-links').length,
                    linkDisplay:el.querySelector(':scope > .site-chrome__footer-links') ? getComputedStyle(el.querySelector(':scope > .site-chrome__footer-links')).display : null,
                    linkGap:el.querySelector(':scope > .site-chrome__footer-links') ? getComputedStyle(el.querySelector(':scope > .site-chrome__footer-links')).marginTop : null,
                    bareText:[...el.childNodes].some(n=>n.nodeType===3 && n.textContent.trim())
                })""")
                expected='block' if width <= 850 else 'flex'
                check(f'{route} {width}px {theme} uses Discover footer layout',
                      frame['display']==expected and frame['border']=='solid'
                      and not frame['overflow'])
                if route in ('index.html','demo.html','research.html','catalog-review.html','whats-new.html','playbooks.html','technologies.html',
                             'about.html','terms/index.html','technology/index.html','hardware-review.html','games.html',
                             'terms/MLD-0001-a-b-test.html', 'terms/MLD-0470-goodhart-s-law.html',
                          'technology/TECH-0303-tohoku-aisin-16-nm-stt-mram-edge-ai-soc.html'):
                    check(f'{route} {width}px {theme} editorial footer groups note and links without loose text',
                          frame['noteGroups']==(0 if route=='hardware-review.html' else 1)
                          and frame['linkGroups']==1 and not frame['bareText'])
                    if width <= 850:
                        check(f'{route} {width}px {theme} footer resources separate from editorial note',
                              frame['linkDisplay']=='block' and
                              frame['linkGap']==('0px' if route=='hardware-review.html' else '8px'))
                if route in ('whats-new.html','catalog-review.html',
                             'terms/MLD-0001-a-b-test.html', 'terms/MLD-0470-goodhart-s-law.html',
                          'technology/TECH-0303-tohoku-aisin-16-nm-stt-mram-edge-ai-soc.html'):
                    check(f'{route} {width}px {theme} global contentinfo outside main',
                          frame['globalLandmark'])
                if ((width==1280 and theme=='light' and route in
                     ('index.html','terms/index.html','games.html','whats-new.html','catalog-review.html'))
                     or (width==390 and theme=='dark' and route in
                         ('whats-new.html','catalog-review.html'))):
                    footer.screenshot(path=str(out / f'footer-{route.replace("/", "-")}-{width}-{theme}.png'))


    # Keep the real workspace pending deterministically; the replacement is
    # only the catalog promise in this test, not any navigation or theme code.
    # Enter Discover through the existing native About drawer, then exercise
    # another primary route before app.js can finish hydration.
    for width in (320, 390):
        for theme in ('light', 'dark'):
            pending_context=browser.new_context(viewport={'width':width,'height':844},color_scheme=theme,reduced_motion='reduce')
            pending=pending_context.new_page()
            pending.route('**/catalog-loader.js',lambda route: route.fulfill(
                status=200,content_type='application/javascript',body='window.ATLAS_READY = new Promise(() => {});'))
            pending.goto(base+'about.html')
            pending.locator('details.site-mobile-chrome__nav > summary').click()
            pending.locator('.site-mobile-chrome__menu a:not(.site-mobile-chrome__brand)[href="index.html#/overview"]').click()
            pending.locator('#catalog-loading').wait_for(state='visible')
            drawer=pending.locator('#discover-mobile-nav')
            drawer.locator(':scope > summary').click()
            if width==390 and theme=='dark':
                pending.screenshot(path=str(out/'pending-drawer-before.png'))
            drawer.locator('a[href="#/dictionary"]').click()
            pending.wait_for_function("location.hash === '#/dictionary' && document.querySelector('#navigation a[data-view=dictionary]').getAttribute('aria-current') === 'page'")
            check(f'{width}px {theme} native-to-pending Discover route dismisses drawer and restores workspace',
                  not drawer.evaluate('el=>el.open') and pending.evaluate("document.activeElement.id==='main' && !document.getElementById('main').inert"))
            if width==390 and theme=='dark':
                pending.screenshot(path=str(out/'pending-drawer-after.png'))
            drawer.locator(':scope > summary').click()
            drawer.locator('a[href="#/dictionary"]').click()
            check(f'{width}px {theme} pending same-route activation returns focus to drawer toggle',
                  not drawer.evaluate('el=>el.open') and pending.evaluate("document.activeElement === document.querySelector('#discover-mobile-nav > summary')"))
            pending_context.close()

    check('no application runtime exceptions',not errors)
    browser.close()
(out/'results.json').write_text(json.dumps({'checks_passed':len(checks),'checks':checks,'base':base},indent=2))
