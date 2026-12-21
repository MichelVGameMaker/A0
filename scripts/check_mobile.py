"""A0 · test du DOM et des interactions sur une origine locale éphémère."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
WIDTHS = (320, 375, 390, 430)

def local_only(route):
    url = urlsplit(route.request.url)
    path = (ROOT / (url.path.lstrip("/") or "index.html")).resolve()
    if url.hostname != "a0.invalid" or ROOT not in path.parents:
        route.abort()
    elif url.path == "/data/exercices.json":
        route.fulfill(json=[])
    elif path.is_file() and path.suffix in (".html", ".js", ".css", ".webmanifest", ".png", ".svg"):
        route.fulfill(path=path)
    else:
        route.fulfill(status=404)

def navigation(page):
    expect(page.locator("#execAddSet.minor, #routineMoveAddSet.minor")).to_have_count(2)
    expect(page.locator("#sessionLocation option").first).to_have_text("Lieu")
    expect(page.locator("#sessionTrainingType option").first).to_have_text("Type de séance")
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":700})
        page.evaluate("""safe=>{
            document.documentElement.style.setProperty('--nav-safe',safe+'px')
            const bar=document.querySelector('.tabbar'), rect=bar.getBoundingClientRect()
            const bottom=document.querySelector('#screenSessions .content').getBoundingClientRect().bottom
            if (rect.height!==64+safe || rect.bottom!==innerHeight || Math.abs(bottom-rect.top)>1)
                throw Error([bottom,rect.top,rect.height])
            for(const [i,id] of ['navMenu','navBack','navTimer'].entries()){
                const disc=getComputedStyle(document.getElementById(id),'::before')
                if(disc.width!=='52px'||disc.height!=='52px') throw Error(id)
                for(const x of [i*innerWidth/3+1,(i+1)*innerWidth/3-1])
                    for(const y of [rect.top+1,rect.bottom-1])
                        if(document.elementFromPoint(x,y)?.closest('button')?.id!==id) throw Error(id)
            }
        }""",34 if width==390 else 0)
        toggle=page.locator("#sessionInfoToggle")
        toggle.tap()
        expect(page.locator("#sessionInfo")).to_have_css("height","0px")
        toggle.tap()
        expect(page.locator("#sessionInfo")).to_be_visible()
        page.touchscreen.tap(2,650)
        expect(page.locator("#mainNavMenu")).to_be_visible()
        page.locator("#navMenu").tap()
        expect(page.locator("#mainNavMenu")).to_be_hidden()
    page.evaluate("document.documentElement.style.removeProperty('--nav-safe')")
    page.set_viewport_size({"width":390,"height":844})

def planning(page):
    page.evaluate("""async () => {
        await db.put('routines',{id:'demo',name:'Séance jambes et abdominaux',moves:[]});
        const plan={id:'fixture',length:7,days:{1:'demo'},startDay:1};
        App.getPlanningPlan=async()=>plan;
    }""")
    for name in ("Meso", "Progression"):
        page.evaluate(f"App.open{name}()")
        screen = page.locator("#screen" + name)
        header = screen.locator(".meso-card__header").first
        header.click()
        expect(header).to_have_attribute("aria-expanded", "true")
        for width in WIDTHS:
            page.set_viewport_size({"width":width,"height":760})
            if name == "Meso":
                tags = screen.locator("#mesoCycleTags .tag")
                expect(tags).to_have_count(8)
                assert tags.evaluate_all("ts=>ts.every(t=>t.scrollWidth<=t.clientWidth && t.offsetHeight>=44)"), width
            assert screen.evaluate("s=>s.scrollWidth<=s.clientWidth+1"), (name,width)
        control = screen.locator(".metric-control-button:visible").first
        control.click()
        expect(control).to_have_attribute("aria-expanded","true")
        page.keyboard.press("Escape")
        expect(control).to_have_attribute("aria-expanded","false")
        if name == "Meso":
            control.click()
            screen.locator(".metric-control-option:visible").last.click()
            expect(control).to_contain_text("10%")
        header.click()
        expect(header).to_have_attribute("aria-expanded","false")

def gallery(page):
    page.evaluate("openDesign.click()")
    root = page.locator("#a0Design")
    pages = root.locator("#dsPages")
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":760})
        for i in range(pages.locator("option").count()):
            pages.select_option(index=i)
            assert root.locator(".dsScroll").evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (width,i)
        pages.select_option(label="Couleurs et typographie")
        assert "NaN" not in root.inner_text()
        pages.select_option(label="Boutons et saisie")
        expect(root.locator(".dsPair .confirm-disc:visible")).to_have_count(4)
        pages.select_option(label="Cartes et modale")
        root.locator("[data-modal]").click()
        footer = root.locator("dialog .modal-actions:visible")
        assert footer.evaluate("""f=>f.children.length===2 &&
          Math.abs(f.children[0].offsetWidth-f.children[1].offsetWidth)<=1 &&
          f.children[0].offsetWidth>f.clientWidth*0.45""")
        root.locator("[value=ok]").click()
        pages.select_option(label="Clavier")
        root.get_by_text("Mode édition").click()
        keys = root.locator(".dsPad button:visible")
        assert keys.evaluate_all("bs=>bs.map(b=>b.offsetHeight)") == [100]*3+[45]*4
        assert keys.evaluate_all("bs=>bs[2].offsetTop+100===bs[6].offsetTop+45")
        root.get_by_text("Mode saisie").click()
        pages.select_option(label="Icônes et menus")
        root.locator("[data-super]").click()
        rows = root.locator(".dsMenu .superset-item")
        def colors():
            return rows.evaluate_all("xs=>xs.map(x=>getComputedStyle(x).borderLeftColor)")
        assert len(set(colors())) == 3
        rows.last.click()
        assert colors()[0] == colors()[2]
        rows.first.click()
        assert colors()[0] == colors()[1]
        root.locator(".dsMenu .major").click()
        pages.select_option(label="Cartes dépliables et valeurs")
        metric = root.locator(".metric-control:visible").first
        metric.locator(".metric-control-button").click()
        metric.locator(".metric-control-option").last.click()
        expect(metric.locator(".is-modified")).to_have_count(1)
    root.locator("[data-back]").click()

def main():
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("A0_CHROMIUM"))
        page = browser.new_page(viewport={"width":390,"height":844},service_workers="block",has_touch=True)
        page.route("**/*",local_only)
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.set_default_timeout(5000)
        page.goto("https://a0.invalid/")
        expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()
        navigation(page)
        planning(page)
        gallery(page)
        page.evaluate("()=>{App.components.confirmDialog.confirm({title:'Update',message:'Test'})}")
        expect(page.locator("#dlgConfirmTitle")).to_be_focused()
        page.keyboard.press("Tab")
        expect(page.locator('#dlgConfirm [data-action=cancel]')).to_be_focused()
        expect(page.locator("#dlgConfirm .confirm-disc")).to_have_count(1)
        page.keyboard.press("Escape")
        expect(page.locator("#dlgConfirm")).not_to_be_visible()
        page.evaluate("""()=>{App.components.confirmDialog.confirm({
            title:'Suppression',message:'Test',variant:'danger',confirmLabel:'Supprimer'})}""")
        expect(page.locator("#dlgConfirm .danger")).to_have_text("Supprimer")
        expect(page.locator("#dlgConfirm .confirm-disc")).to_have_count(0)
        expect(page.locator("#dlgConfirm .minor")).to_have_text("Annuler")
        assert not errors, errors
        browser.close()
    print("A0 · interactions et dimensions vérifiées", WIDTHS)

if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Exécuter sans -O pour conserver les assertions")
    main()
