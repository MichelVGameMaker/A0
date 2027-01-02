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
    expect(page.locator("#sessionTrainingType option").first).to_have_text("Type")
    assert page.locator("select").evaluate_all("""fields => fields.length > 0 && fields.every(s =>
        getComputedStyle(s).display === 'none' &&
        s.nextElementSibling?.matches('.metric-control') &&
        s.nextElementSibling.querySelector('button').id === s.id+'Button')""")
    location = page.locator("#sessionLocationButton")
    expect(location).to_have_text("Lieu")
    location.tap()
    menu = page.locator(".metric-control-menu:modal")
    gym = menu.get_by_role("button", name="Salle", exact=True)
    expect(gym.locator("svg")).to_have_count(1)  # Location icon, selection uses ::after.
    gym.tap()
    expect(location).to_have_text("Salle")
    assert page.evaluate("""async () => {
        await App.waitForSessionMetadata()
        return (await db.getSession(App.ymd(App.activeDate))).location === 'gym'
    }""")
    fatigue = page.locator("#sessionFatigueButton")
    fatigue.tap()
    menu.get_by_role("button", name="10", exact=True).tap()
    expect(fatigue).to_have_text("10")
    assert page.evaluate("""async () => {
        await App.waitForSessionMetadata()
        const s = await db.getSession(App.ymd(App.activeDate))
        return s.fatigue === 10 && s.location === 'gym'
    }""")
    fatigue.tap()
    menu.get_by_role("button", name="Fatigue", exact=True).tap()
    page.evaluate("App.waitForSessionMetadata()")
    location.tap()
    menu.get_by_role("button", name="Lieu", exact=True).tap()
    expect(location).to_have_text("Lieu")
    page.evaluate("App.waitForSessionMetadata()")
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":700})
        assert fatigue.locator(".metric-control-value").evaluate("el => el.scrollWidth <= el.clientWidth")
        widths = page.locator("#sessionInfo .training-location-row .metric-control-button").evaluate_all(
            "xs=>xs.map(el=>el.offsetWidth)")
        assert len(widths) == 3 and all(abs(w - 2*widths[2]) <= 1 for w in widths[:2])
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
        expect(page.locator("#sessionInfoToggle")).to_have_count(0)
        expect(page.locator("#navMenu")).to_have_attribute("aria-label","Changer de section")
        expect(page.locator("#sessionInfo")).to_be_visible()
        page.touchscreen.tap(2,650)
        expect(page.locator("#mainNavMenu")).to_be_visible()
        page.locator("#navMenu").tap()
        expect(page.locator("#mainNavMenu")).to_be_hidden()
    page.evaluate("document.documentElement.style.removeProperty('--nav-safe')")
    page.set_viewport_size({"width":390,"height":844})

def action_badges(page):
    grey = "rgb(187, 187, 187)"
    page.locator("#btnAddExercises").click()
    add = page.locator("#btnAddSelected")
    expect(add).to_be_visible()
    expect(add).to_be_disabled()
    assert add.evaluate("b=>getComputedStyle(b,'::after').backgroundColor") == grey
    page.evaluate("App.openShareSessionsDialog()")
    expect(page.locator("#shareSessionsConfirm")).to_have_text("Confirmer")
    expect(page.locator("#shareSessionsCancel .cancel-disc")).to_have_css("background-color","rgb(104, 104, 104)")
    page.locator("#shareSessionsCancel").click()
    expect(page.locator("#dlgShareSessions")).to_be_hidden()
    page.evaluate("""async()=>{
        await db.put('exercises',{id:'origin',name:'Test',origin:'user'})
        await App.openExerciseEdit({currentId:'origin'})
    }""")
    expect(page.locator("#exEditOrigin")).to_have_text("Exercice créé")
    page.evaluate("App.openExerciseEdit()")
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":760})
        assert page.evaluate("""exEditOk.getBoundingClientRect().right<=innerWidth &&
            exEditTitle.getBoundingClientRect().right<=exEditOk.getBoundingClientRect().left"""), width
    page.evaluate("App.openPreferences()")
    page.locator("#btnPreferencesVibration").tap()
    vibration = page.locator("#prefSetVibration")
    expect(vibration.locator(".tag")).to_have_count(2)
    if page.evaluate("App.components.controls.canVibrate()"):
        expect(vibration.locator(".selected")).to_have_text("Activée")
        vibration.get_by_text("Désactivée", exact=True).tap()
        page.locator("#dlgVibration [data-action=confirm]").tap()
        page.locator("#btnPreferencesVibration").tap()
        assert page.evaluate("JSON.parse(localStorage['a0.preferences']).setVibration === false")
        expect(vibration.locator(".selected")).to_have_text("Désactivée")
        vibration.get_by_text("Activée", exact=True).tap()
        expect(vibration.locator(".selected")).to_have_text("Activée")
    else:
        expect(vibration.locator(".tag:disabled")).to_have_count(2)
    page.locator("#dlgVibration [data-action=confirm]").tap()
    page.locator("#btnPreferencesRest").click()
    page.locator("#prefRestMinutes").click()
    key = page.locator(".inline-keyboard-action--confirm")
    expect(key).to_have_text("Confirmer")
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":760})
        assert key.evaluate("b=>b.scrollWidth<=b.clientWidth+1 && b.getBoundingClientRect().right<=innerWidth"), width
    key.click()
    page.locator("#prefRestCancel").click()
    page.reload()
    expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()

def checked_indicator(row):
    assert row.evaluate("""row => {
        const mark=getComputedStyle(row,'::after'), box=getComputedStyle(row)
        const sample=document.createElement('span')
        sample.style.color='var(--emphase)'
        row.append(sample)
        const accent=getComputedStyle(sample).color
        sample.remove()
        return row.getAttribute('aria-pressed')==='true' &&
            mark.width==='22px' && mark.height==='22px' && mark.backgroundColor===accent &&
            (row.matches('.metric-control-option')
              ? mark.borderRadius==='50%' && mark.order==='-1' && mark.backgroundImage==='none' && mark.borderColor==='rgb(255, 255, 255)'
              : mark.borderRadius==='4px' && mark.backgroundImage!=='none') &&
            box.backgroundColor!=='rgba(0, 0, 0, 0)' &&
            (!row.matches('.metric-control-option') || (box.borderWidth==='0px' && box.boxShadow.includes('0px 1px inset') && box.backgroundColor==='rgb(230, 250, 248)'))
    }""")

def radio_alignment(labels):
    expect(labels).to_have_count(3)
    assert labels.evaluate_all("""rows=>rows.every(row=>{
        const dot=row.querySelector('input').getBoundingClientRect()
        const text=row.querySelector('span').getBoundingClientRect()
        return dot.right < text.left && Math.abs(dot.top+dot.height/2-text.top-text.height/2)<1 &&
            row.scrollWidth<=row.clientWidth+1 && row.offsetHeight>=44
    })""")
    assert labels.evaluate_all("rows=>rows.every(r=>r.lastElementChild.offsetHeight<parseFloat(getComputedStyle(r).fontSize)*1.5)")
    assert labels.last.evaluate("""row=>{
        const text=row.lastElementChild, initial=text.textContent
        text.textContent=(initial+' ').repeat(6)
        const dot=row.firstElementChild.getBoundingClientRect(), box=text.getBoundingClientRect()
        text.textContent=initial
        return box.height>44 && dot.right<box.left && Math.abs(dot.top+dot.height/2-box.top-box.height/2)<1
    }""")

def selector_alignment(menu):
    # Wait for the opening transform before comparing the actual on-screen edges.
    assert menu.evaluate("""async m => {
        await Promise.all(m.getAnimations().map(a=>a.finished))
        const b=m.previousElementSibling.getBoundingClientRect(), r=m.getBoundingClientRect()
        const below=innerHeight-8-b.top, above=b.bottom-8
        const alignBottom=below<r.height && above>below
        const y=alignBottom ? b.bottom-r.height : b.top
        const origin=parseFloat(getComputedStyle(m).transformOrigin.split(' ')[1])
        const anchor=Math.min(r.height, Math.max(0,(alignBottom ? b.bottom : b.top)-r.top))
        return getComputedStyle(m.previousElementSibling).backgroundColor==='rgb(255, 255, 255)' &&
            r.height <= innerHeight * .9 + 1 && Math.abs(origin-anchor)<1 &&
            Math.abs(r.top-Math.max(8,Math.min(innerHeight-8-r.height,y)))<1 &&
            getComputedStyle(m).backgroundColor==='rgb(255, 255, 255)'
    }""")

def library_selector(page):
    page.evaluate("App.openExercises({callerScreen:'screenSettings',presetGroupFilter:'arms'})")
    root = page.locator("#screenExercises")
    group = root.locator("#exFilterGroupButton")
    expect(group).to_have_text("Bras")
    expect(root.locator("select:visible")).to_have_count(0)
    equipment = root.locator("#exFilterEquipButton")
    expect(equipment).to_be_visible()
    group.tap()
    menu = root.locator(".metric-control-menu:modal")
    expect(menu).to_be_visible()
    selector_alignment(menu)
    checked_indicator(menu.locator('[aria-pressed="true"]'))
    # Tap through the transparent backdrop at the actual location of the create button.
    create = root.locator("#exOkList")
    box = create.bounding_box()
    page.touchscreen.tap(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
    expect(group).to_have_attribute("aria-expanded","false")
    expect(root).to_be_visible()
    expect(group).to_have_text("Bras")
    group.tap()
    menu.get_by_role("button", name="Jambes", exact=True).tap()
    expect(root.locator("#exFilterGroup")).to_have_value("legs")
    equipment.tap()
    menu.get_by_role("button", name="Machine", exact=True).tap()
    expect(root.locator("#exFilterEquip")).to_have_value("Machine")
    expect(group).to_have_text("Jambes")
    group.tap()
    menu.get_by_role("button", name="Groupe musculaire", exact=True).tap()
    expect(root.locator("#exFilterGroup")).to_have_value("")
    create.tap()
    expect(page.locator("#screenExerciseEdit")).to_be_visible()
    tags=page.locator("#exSecMuscles .tag")
    expect(tags.first).to_have_text("Abdos")
    expect(page.locator('#exSecMuscles [data-value="cardiovascular system"]')).to_have_text("Cardio")
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":760})
        assert tags.evaluate_all("""xs=>new Set(xs.map(x=>x.offsetLeft)).size===3 &&
            xs.every(x=>getComputedStyle(x).justifyContent==='flex-start' &&
              getComputedStyle(x).textAlign==='left' && x.scrollWidth<=x.clientWidth+1)""")
    page.locator("#exTargetMuscleButton").tap()
    page.locator(".metric-control-menu:modal").get_by_role("button",name="Abdos",exact=True).tap()
    expect(page.locator("#exTargetMuscle")).to_have_value("abs")
    expect(page.locator("#exGroupInfo")).to_have_text("Taille • Centre • Tronc")
    page.reload()
    expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()

def session_dialogs(page):
    page.evaluate("""async () => {
        await db.put('routines',{id:'demo',name:'Routine contrôle A0',moves:[]})
        window.originalDates=db.listSessionDatesWithActivity
        db.listSessionDatesWithActivity=()=>new Promise(resolve=>window.finishDates=resolve)
    }""")
    page.locator("#btnSessionEditFull").tap()
    page.locator("#sessionShare").tap()
    share = page.locator("#dlgShareSessions:modal")
    expect(share).to_be_visible()
    expect(share.locator(".modal-title")).to_be_focused()
    expect(share.locator("#shareSessionsConfirm")).to_be_disabled()
    share.locator("#shareSessionsCancel").tap()
    expect(share).to_be_hidden()
    page.evaluate("()=>{db.listSessionDatesWithActivity=window.originalDates; window.finishDates([])}")
    expect(page.locator("#dlgShareSessions")).to_be_hidden()
    page.locator("#btnSessionEditFull").tap()
    page.locator("#sessionShare").tap()
    expect(share).to_be_visible()
    expect(share.get_by_text("Chargement des séances…", exact=True)).to_be_hidden()
    share.locator("#shareSessionsCancel").tap()
    expect(share).to_be_hidden()
    page.locator("#btnAddRoutines").tap()
    row = page.locator("#routineCatalog .clickable").filter(has_text="Routine contrôle A0")
    if not row.locator("input").is_checked():
        row.tap()
    page.locator("#btnAddSelectedRoutines").tap()
    routine = page.locator("#dlgRoutineAddMode:modal")
    expect(routine).to_be_visible()
    expect(routine.locator(".modal-title")).to_be_focused()
    expect(routine.locator("#routineAddModeTemplate")).to_be_checked()
    routine.locator("#routineAddModeCancel").tap()
    expect(routine).to_be_hidden()
    expect(page.locator("#routineCatalog")).to_be_hidden()
    expect(page.locator("#screenSessions")).to_be_visible()

def dialogs(page):
    page.evaluate("""() => {
        for (const button of document.querySelectorAll('dialog [data-action=confirm]')) {
            const cancel = button.previousElementSibling
            if (!button.closest('.modal-actions') || cancel?.dataset.action !== 'cancel'
                || cancel.textContent.trim() !== 'Annuler') throw Error(button.closest('dialog').id)
        }
    }""")
    page.evaluate("App.openData()")
    expect(page.locator("#navBack")).to_have_attribute("aria-label","Retour à Réglages")
    page.evaluate("App.openAdmin()")
    downloads = []
    page.on("download", lambda file: downloads.append(file.suggested_filename))
    page.locator("#btnDataExportExercises").click()
    page.locator("#dlgConfirm .minor").click()
    expect(page.locator("#dlgConfirm")).to_be_hidden()
    expect(page.locator("#btnDataExportExercises")).to_be_enabled()
    assert not downloads
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":700})
        page.evaluate("()=>{App.resolveRoutineAddMode()}")
        dialog = page.locator("#dlgRoutineAddMode")
        expect(dialog).to_be_visible()
        expect(dialog.get_by_role("radiogroup",name="Valeurs pour les séries ajoutées")).to_be_visible()
        radio_alignment(dialog.locator(".routine-add-mode-option"))
        control = dialog.locator(".metric-control-button").last
        control.tap()
        menu = dialog.locator(".metric-control-menu:modal")
        expect(menu).to_be_visible()
        selector_alignment(menu)
        assert menu.evaluate("""m=>{
            const r = m.getBoundingClientRect()
            return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
                m.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
        }""")
        page.keyboard.press("Escape")
        expect(control).to_have_attribute("aria-expanded","false")
        dialog.locator("#routineAddModeCancel").tap()
        expect(dialog).to_be_hidden()
    page.reload()
    expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()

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
        if name == "Meso":
            cycles = screen.locator("#mesoCycleControls")
            cycles.locator("button.metric-control-button").tap()
            expect(cycles.locator(".metric-control-option")).to_have_count(8)
            page.keyboard.press("Escape")
        control = screen.locator(".metric-control-row .metric-control-button:visible").first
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

def press_feedback(page):
    button = page.locator("#btnAddRoutines")
    button.scroll_into_view_if_needed()
    box = button.bounding_box()
    x, y = box["x"]+box["width"]/2, box["y"]+box["height"]/2
    page.mouse.move(x, y)
    page.emulate_media(reduced_motion="reduce")
    page.mouse.down()
    expect(button).to_have_css("scale", "none")
    page.mouse.move(x, box["y"]-10)
    page.mouse.up()
    page.emulate_media(reduced_motion="no-preference")
    page.mouse.move(x, y)
    page.mouse.down()
    assert button.evaluate("""async el => {
        const a = el.getAnimations().find(a=>a.effect.getKeyframes().some(k=>k.scale))
        if (!a) return false
        await a.finished
        const rect=el.getBoundingClientRect()
        return a.effect.getKeyframes().every(k=>parseFloat(k.translate)===0 && !parseFloat(k.translate.split(' ')[1])) &&
            Math.abs(rect.height/el.offsetHeight-.91)<.01 && Math.abs(rect.width/el.offsetWidth-.981)<.01
    }""")
    page.mouse.move(x, box["y"]-10)
    expect(button).to_have_css("scale","none")
    page.mouse.up()
    expect(page.locator("#screenSessions")).to_be_visible()
    expect(page.locator("#screenRoutineList")).to_be_hidden()
    # Hold the release animation at its first frame, then finish it deterministically.
    page.evaluate("""() => {
        window.actionCount = 0
        btnAddRoutines.addEventListener('click', e=>{
            window.actionCount++
            e.stopImmediatePropagation()
        }, {capture:true})
        btnAddRoutines.addEventListener('pointerup', ()=>{
            window.releaseAnimation=btnAddRoutines.getAnimations().find(a=>a.effect.getKeyframes().length===6)
            releaseAnimation.pause()
        }, {once:true})
    }""")
    button.tap()
    assert page.evaluate("actionCount===0 && releaseAnimation.effect.getTiming().duration===220")
    page.evaluate("releaseAnimation.finish()")
    page.wait_for_function("actionCount===1")
    # Probe the actual week strip before the date action replaces its buttons.
    day = page.locator("#weekStrip .week-page:has(.selected) .day-cell:not(.selected)").first
    day.evaluate("""el => el.addEventListener('pointerup', () => {
        const animations = el.getAnimations()
        window.paint = animations.find(a=>a.transitionProperty==='border-left-color')
        window.bounce = animations.find(a=>a.effect.getKeyframes().some(k=>k.scale))
        animations.forEach(a=>a.pause())
    }, {once:true})""")
    day.tap()
    assert day.evaluate("""el => {
        const timing = paint.effect.getComputedTiming()
        return timing.delay===40 && timing.duration===180 &&
            timing.endTime===bounce.effect.getComputedTiming().endTime &&
            !el.classList.contains('selected') && el.dataset.release==='on'
    }""")
    day.evaluate("""el=>{
        window.newDay=el
        window.oldDay=document.querySelector('#weekStrip .selected')
        oldDay.getAnimations().forEach(a=>a.finish())
        App.populateRoutineSelect=()=>new Promise(()=>{})
        el.getAnimations().forEach(a=>a.finish())
    }""")
    page.wait_for_function("!document.querySelector('#weekStrip [data-release]')")
    assert page.evaluate("""newDay.matches('.selected[aria-pressed=true]') &&
        oldDay.matches('[aria-pressed=false]:not(.selected)') &&
        getComputedStyle(newDay).boxShadow === 'none' && getComputedStyle(newDay).borderLeftColor === 'rgb(2, 204, 186)' &&
        getComputedStyle(oldDay).borderLeftColor !== 'rgb(2, 204, 186)'""")
    page.reload()
    expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()

def gallery(page):
    page.evaluate("App.components.modalDialog.show(dlgRoutineActions)")
    expect(page.locator("#dlgRoutineActions form")).to_be_focused()
    page.keyboard.press("Tab")
    expect(page.locator("#routineUseAction")).to_be_focused()
    page.keyboard.press("Escape")
    page.evaluate("openDesign.click()")
    root = page.locator("#a0Design")
    pages = root.locator("#dsPagesButton")
    expect(pages).to_have_text("Sélection et navigation")
    expect(root.locator("#dsCompare")).to_have_count(0)
    def show(label):
        pages.click()
        root.locator(".metric-control-menu:modal").get_by_role("button",name=label,exact=True).click()
        expect(pages).to_have_text(label)
        expect(root.locator(".metric-control-menu:modal")).to_have_count(0)
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":760})
        for i, label in enumerate(root.locator("#dsPages option").all_text_contents()):
            show(label)
            assert root.locator(".dsScroll").evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (width,i)
        expect(root.locator("#dsVolumeSummary .stats-chart-bar")).to_have_count(4)
        expect(root.locator("#dsVolumeSummary .analysis-goal")).to_have_count(2)
        expect(root.locator("#dsMetricSummary .analysis-change")).to_have_text("+2 kg vs 07/12")
        show("Sélection et navigation")
        expect(root.locator("section:visible h2")).to_have_text(["Onglets","Calendrier","Navigation basse"])
        expect(root.locator(".dsDays [aria-pressed=true]")).to_have_css("background-color","rgb(230, 250, 248)")
        expect(root.locator(".dsPills [aria-pressed=true]")).to_have_css("background-color","rgb(2, 204, 186)")
        assert root.locator(".dsNav [aria-pressed=true]").evaluate("el=>getComputedStyle(el,'::before').backgroundColor==='rgb(2, 204, 186)'")
        show("Couleurs et typographie")
        assert "NaN" not in root.inner_text()
        show("Boutons et saisie")
        radio_alignment(root.locator("label:has([name=dsSource])"))
        expect(root.locator(".choice-row:visible")).to_have_count(7)
        expect(root.locator("#dsPages option").filter(has_text="Cases et options")).to_have_count(0)
        expect(root.locator(".choice-row input.app-check[type=radio]")).to_have_count(5)
        expect(root.locator("#dsSymmetry .tag")).to_have_count(2)
        expect(root.locator("#dsSymmetry .selected")).to_have_text("Symétrique")
        expect(root.locator("#dsRating .tag")).to_have_count(11)
        for tag in ("#dsMono", "#dsMulti"):
            expect(root.locator(tag+" .selected").first).to_have_css("background-color","rgb(230, 250, 248)")
        expect(root.locator("#dsMono .selected")).to_have_css("border-radius","999px")
        assert root.locator("#dsMulti .tag").evaluate_all("xs => xs.every(x=>getComputedStyle(x).borderRadius !== '999px')")
        for selector in ("input.input:not([aria-invalid])","textarea.input"):
            field = root.locator(selector).first
            field.focus()
            expect(field).to_have_css("outline-style","none")
            expect(field).to_have_css("background-color","rgb(255, 255, 255)")
        if width == 390:
            root.locator(".radio-group label").nth(1).tap()
            expect(root.locator("[name=dsSource]:checked")).to_have_count(1)
            expect(root.locator(".radio-group label").nth(1)).to_have_css("background-color","rgb(230, 250, 248)")
            assert root.locator("#dsMulti .selected").first.evaluate("""el=>{
                const mark=getComputedStyle(el,'::before')
                return mark.backgroundImage!=='none' && mark.backgroundColor==='rgb(2, 204, 186)'
            }""")
            rating=root.locator("#dsRating")
            rating.evaluate("""group=>{
                window.slideFrames=null
                const observer=new MutationObserver(()=>{
                    const slider=group.querySelector('.tag-slider')
                    if (!slider) return
                    const slide=slider.getAnimations()[0]
                    window.slideFrames=slide.effect.getKeyframes()
                    // Force the slider to finish before the button releases its preview.
                    const target=group.querySelector('[data-release=on]')
                    target.getAnimations().forEach(a=>a.pause())
                    slide.finish()
                    slide.finished.then(()=>requestAnimationFrame(()=>{
                        const style=getComputedStyle(target)
                        window.handoff=[style.backgroundColor,style.boxShadow]
                        target.getAnimations().forEach(a=>a.finish())
                    }))
                    observer.disconnect()
                })
                observer.observe(group,{childList:true})
            }""")
            rating.locator(".tag").last.tap()
            expect(rating.locator(".selected")).to_have_text("10")
            expect(rating.locator(".tag-slider")).to_have_count(0)
            assert rating.locator(".selected").evaluate("""el=>{
                const style=getComputedStyle(el)
                return handoff[0]==='rgb(230, 250, 248)' && handoff[0]===style.backgroundColor &&
                    handoff[1]!=='none' && handoff[1]===style.boxShadow
            }""")
            assert page.evaluate("""slideFrames.length===6 && new DOMMatrix(slideFrames[0].transform).m42!==0""")
            mono = root.locator("#dsMono")
            expect(mono.locator(".tag")).to_have_count(4)
            for index in (1, 2, 3, 0, 0):
                tag = mono.locator(".tag").nth(index)
                tag.tap()
                expect(tag).to_have_attribute("aria-pressed", "true")
                expect(mono.locator("[data-release]")).to_have_count(0)
                expect(mono.locator(".selected")).to_have_count(1)
            root.locator("#dsMulti .tag").first.tap()
            expect(root.locator("#dsMulti .selected")).to_have_count(2)
            material = root.locator("#dsMaterialButton")
            source = root.locator("#dsMaterial")
            material.tap()
            menu = root.locator(".metric-control-menu:modal")
            expect(menu.locator("[aria-pressed=true]")).to_be_focused()
            page.keyboard.press("ArrowDown")
            expect(menu.locator(":focus")).to_have_css("text-decoration-line","none")
            page.keyboard.press("Enter")
            expect(material).to_be_focused()
            expect(material).to_have_css("outline-style","none")
            expect(material).to_have_css("border-left-color","rgb(2, 204, 186)")
            for count in (14, 30):
                source.evaluate("""(s,n) => {
                    while (s.length < n) s.add(new Option(String(s.length)))
                    s.selectedIndex = n-1
                }""", count)
                material.tap()
                choices = root.locator(".metric-control-menu:modal")
                selector_alignment(choices)
                assert choices.locator("[aria-pressed=true]").evaluate("""el=>{
                    const mark=getComputedStyle(el,'::after')
                    return mark.order==='-1' && mark.borderRadius==='50%' && mark.backgroundImage==='none' &&
                        mark.borderColor==='rgb(255, 255, 255)' && getComputedStyle(el).outlineStyle==='none' &&
                        getComputedStyle(el).textDecorationLine==='none' &&
                        getComputedStyle(el.parentElement.firstElementChild,'::after').backgroundColor===
                            getComputedStyle(document.querySelector('#dsMulti .tag:not(.selected)')).backgroundColor
                }""")
                assert choices.evaluate("""(m,n) => {
                    const h=m.getBoundingClientRect(), selected=m.lastElementChild.getBoundingClientRect()
                    return selected.bottom<=h.bottom+1 && selected.top>=h.top-1 &&
                        (n===14 ? m.scrollHeight<=m.clientHeight :
                         m.scrollHeight>m.clientHeight && Math.abs(h.height-innerHeight*.9)<1)
                }""", count)
                page.keyboard.press("Escape")
            source.evaluate("s=>{s.length=3;s.selectedIndex=0}")
        expect(root.locator(".dsPair .confirm-disc:visible")).to_have_count(4)
        discs = root.locator(".dsPair button:disabled .action-disc:visible")
        expect(discs).to_have_count(4)
        assert discs.evaluate_all("ds=>ds.every(d=>getComputedStyle(d).backgroundColor==='rgb(187, 187, 187)')")
        show("Cartes et modale")
        root.locator("[data-modal]").click()
        expect(root.locator("dialog[open] .modal-footer")).to_have_css("background-color","rgb(255, 255, 255)")
        footer = root.locator("dialog .modal-actions:visible")
        assert footer.evaluate("""f=>f.children.length===2 &&
          Math.abs(f.children[0].offsetWidth-f.children[1].offsetWidth)<=1 &&
          f.children[0].offsetWidth>f.clientWidth*0.45""")
        root.locator("[value=ok]").click()
        show("Clavier")
        root.get_by_text("Mode édition").click()
        keys = root.locator(".dsPad button:visible")
        expect(keys.first.locator(".delete-disc")).to_have_count(1)
        assert keys.evaluate_all("bs=>bs.map(b=>b.offsetHeight)") == [100]*3+[45]*4
        assert keys.evaluate_all("bs=>bs[2].offsetTop+100===bs[6].offsetTop+45")
        root.get_by_text("Mode saisie").click()
        show("Icônes et menus")
        root.locator("[data-super]").click()
        rows = root.locator(".dsMenu .superset-item")
        def colors():
            return rows.evaluate_all("xs=>xs.map(x=>getComputedStyle(x).borderLeftColor)")
        expect(rows).to_have_count(3)
        assert len(set(colors())) == 3
        rows.last.click()
        expect(rows.last).to_have_attribute("aria-pressed","true")
        checked_indicator(rows.last)
        assert colors()[0] == colors()[2]
        rows.first.click()
        expect(rows.first).to_have_attribute("aria-pressed","false")
        assert colors()[0] == colors()[1]
        root.locator(".dsMenu .major").click()
        show("Cartes dépliables et valeurs")
        metric = root.locator("#dsFold .metric-control:visible").first
        metric.locator(".metric-control-button").click()
        menu = metric.locator("dialog:modal")
        expect(menu.locator(".metric-control-option")).to_have_count(12)
        assert menu.evaluate("""m => Math.abs(m.offsetWidth - innerWidth * .6) <= 1
            && m.scrollHeight <= m.clientHeight && [...m.children].every(row => row.offsetHeight >= 44)""")
        metric.locator(".metric-control-option").last.click()
        expect(metric.locator(".is-modified")).to_have_count(1)
    root.locator("[data-back]").click()
    expect(root).to_be_hidden()

def note_dialogs(page):
    original = page.viewport_size
    for height in (844, 380):
        page.set_viewport_size({"width":390, "height":height})
        for name in ("RoutineDetails", "SessionComment", "ExecDetails", "RoutineMoveDetails"):
            dialog = page.locator("#dlg" + name)
            dialog.evaluate("d => App.components.modalDialog.open(d)")
            dialog.locator("textarea").focus()
            assert dialog.evaluate("""d => {
                const group = d.querySelector('.note-fields');
                const field = group.querySelector('textarea');
                const stacks = [...group.children];
                const fits = block => {
                    const last = block.lastElementChild;
                    return Math.abs(last.getBoundingClientRect().bottom - block.getBoundingClientRect().bottom) < 2;
                };
                if (group.classList.contains('note-fields--exercise'))
                    return Math.abs(field.offsetHeight * 2 - group.clientHeight) <= 1;
                return stacks.every(fits) && stacks.every(s => s.offsetHeight === stacks[0].offsetHeight)
                    && fits(group);
            }"""), (name, height)
            dialog.locator('[data-action=cancel]').click()
            expect(dialog).not_to_be_visible()
    page.set_viewport_size(original)

def series_keyboard(page):
    page.goto("https://a0.invalid/")
    expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()
    page.evaluate("""()=>{
        sessionCommentsPreview.textContent='Une longue note '.repeat(60)
        const css=getComputedStyle(sessionCommentsPreview)
        if(sessionCommentsPreview.clientHeight>2*parseFloat(css.lineHeight)+1 ||
           sessionCommentsPreview.scrollHeight<=sessionCommentsPreview.clientHeight) throw Error('Aperçu')
        for(const field of document.querySelectorAll('textarea.input,.session-comment-instructions')){
            const dialog=field.closest('dialog'), screen=field.closest('.screen')
            if(dialog) dialog.showModal()
            if(screen) screen.hidden=false
            if(field.clientHeight<80 || getComputedStyle(field).whiteSpace!=='pre-wrap') throw Error(field.id)
            if(dialog) dialog.close()
            if(screen) screen.hidden=true
        }
    }""")
    keyboard=page.locator("#inlineSeriesKeyboard")
    actions=keyboard.locator(".inline-keyboard-action")
    def tap(label):
        actions.filter(has_text=label).tap()
    def unlinked():
        expect(actions).to_have_count(1)
        expect(actions).to_contain_text("fermer")
        assert actions.bounding_box()["height"]>=90
    page.locator("#navTimer").tap()
    unlinked()
    tap("fermer")
    expect(keyboard).to_be_hidden()
    page.evaluate("""async()=>{
        const date=App.ymd(App.activeDate)
        const sets=[8,10,12].map((reps,i)=>({pos:i+1,reps,weight:25,rest:80,rpe:8,done:false}))
        await db.put('exercises',{id:'x',name:'Test'})
        await db.put('routines',{id:'test',name:'Test',moves:[{id:'m',exerciseId:'x',exerciseName:'Test',sets}]})
        const sample={id:'s',exercise_name:'Test',exercise_id:'x',sets}
        await db.saveSession({date,exercises:[sample,{...sample,id:'s2',exercise_id:'x2'}]})
        const paints=[]
        const observer=new MutationObserver(records=>paints.push(...records.map(r=>r.addedNodes.length)))
        observer.observe(sessionList,{childList:true})
        const animate=Element.prototype.animate
        window.setEffects=[]
        Element.prototype.animate=function(frames,options){
            if(this.matches('.set-row')) setEffects.push([this.dataset.index,frames[0].opacity===0?'add':'done'])
            return animate.call(this,frames,options)
        }
        await App.renderSession()
        observer.disconnect()
        if(paints.join()!=='2' || setEffects.length) throw Error('Affichage progressif de la séance')
        await db.saveSession({date,exercises:[sample]})
        await App.openExecEdit({currentId:'s',dateKey:date,focusSetIndex:0,focusField:'reps'})
    }""")
    rows=page.locator("#execSets .exec-set-row")
    def selected(index):
        expect(rows.nth(index).locator(".exec-reps-cell.set-edit-input--active")).to_be_visible()
        expect(keyboard.get_by_label("Basculer en mode édition")).to_be_visible()
    def delete():
        keyboard.get_by_label("Basculer en mode édition").tap()
        keyboard.locator('[data-key="trash"]').tap()
    selected(0)
    page.locator("#execAddSet").tap()
    expect(rows).to_have_count(4)
    selected(3)
    assert page.evaluate("setEffects") == [["3","add"]]
    expect(page.locator("#navBack")).to_have_attribute("aria-label","Retour à Séance")
    delete()
    rows.first.locator(".exec-reps-cell").tap()
    selected(0)
    page.evaluate("window.originalSetRows = Array.from(execSets.children)")
    tap("fait")
    expect(page.locator("#execSets .exec-set-executed")).to_have_count(1)
    assert page.locator("#execTotals").evaluate("""header => {
        const row = document.querySelector('#execSets .set-row');
        const center = el => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2;
        return header.getBoundingClientRect().bottom <= row.getBoundingClientRect().top &&
            [...header.children].slice(0,5).map(c=>c.firstChild.textContent).join() === 'Séries,Réps,Poids,RPE,Repos' &&
            header.children.length === 6 && !header.lastElementChild.querySelector('strong') &&
            [...header.children].every((c,i)=>Math.abs(center(c)-center(row.children[i]))<1);
    }""")
    expect(page.locator("#execTotals strong")).to_have_text(["1","8","200","8","1:20"])
    assert page.evaluate("setEffects") == [["3","add"],["0","done"]]
    assert rows.first.evaluate("""row => row===originalSetRows[0] &&
        row.hasAttribute('data-confirmed') && getComputedStyle(row,'::after').backgroundImage!=='none'""")
    tap("Suivant")
    selected(1)
    expect(page.locator("#execSets .exec-set-planned")).to_have_count(2)
    delete()
    expect(rows).to_have_count(2)
    selected(1)
    expect(rows.nth(1).locator(".exec-reps-cell")).to_have_value("12")
    tap("fait")
    tap("Ajouter")
    expect(rows).to_have_count(3)
    selected(2)
    delete()
    expect(rows).to_have_count(2)
    selected(1)
    tap("fait")
    keyboard.locator(".inline-keyboard-timer-unlink").tap()
    unlinked()
    tap("fermer")
    expect(keyboard).to_be_hidden()
    expect(page.locator("#screenSessions")).to_be_visible()
    page.evaluate("App.openExecEdit({currentId:'s',dateKey:App.ymd(App.activeDate)})")
    page.evaluate("window.originalSetRows = Array.from(execSets.children)")
    rows.first.locator(".exec-reps-cell").tap()
    selected(0)
    tap("prévu")
    expect(keyboard).to_be_hidden()
    expect(page.locator("#execSets .exec-set-row.exec-set-planned")).to_have_count(1)
    assert page.evaluate("""originalSetRows.length === execSets.children.length &&
        originalSetRows.every((el,i)=>execSets.children[i]===el) &&
        !originalSetRows[0].hasAttribute('data-confirmed')""")
    page.evaluate("App.openRoutineMoveEdit({routineId:'test',moveId:'m',focusSetIndex:1})")
    rows=page.locator("#routineMoveSets .routine-set-row")
    selected(1)
    expect(page.locator("#routineTotals strong").first).to_have_text("3")
    page.locator("#routineMoveAddSet").tap()
    selected(3)
    for count in (3,2,1,0):
        delete()
        expect(rows).to_have_count(count)
        if count:
            selected(count-1)
    expect(keyboard).to_be_hidden()

def calendar(page):
    page.goto("https://a0.invalid/")
    expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()
    page.evaluate("""()=>{
        App.today=()=>new Date(2026,11,21)
        App.activeDate=App.today()
        App.calendarMonth=new Date(2026,11,1)
        db.getActivePlan=async()=>null
        db.listSessionDates=async()=>[{date:App.ymd(new Date(2026,11,1))}]
        db.listSessionDatesWithActivity=async()=>[{date:App.ymd(new Date(2026,11,24))}]
    }""")
    title=page.locator("#calTitle")
    dialog=page.locator("#dlgCalendar")
    close=dialog.locator(".modal-footer .btn.minor")
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":568})
        page.locator("#btnDateNav").tap()
        expect(title).to_have_text("décembre 2026")
        dialog.evaluate("async el=>{await Promise.all(el.getAnimations().map(a=>a.finished))}")
        days = dialog.locator('[data-date]')
        expect(days).to_have_count(35)
        expect(days.first).to_have_attribute('data-date','2026-11-30')
        expect(days.last).to_have_attribute('data-date','2027-01-03')
        expect(days.first).to_have_css('color','rgb(104, 104, 104)')
        expect(days.last).to_have_accessible_name('3 janvier 2027')
        expect(dialog.locator('.outside-month')).to_have_count(4)
        size=dialog.bounding_box()
        footer=close.bounding_box()
        assert footer["x"] < width/2 and 0 <= width/2 - footer["x"] - footer["width"] <= 8
        expect(dialog.locator("#calConfirm")).to_be_hidden()
        title.tap()
        expect(title).to_have_text("2026")
        months=dialog.locator(".year-grid button")
        expect(months).to_have_count(12)
        assert dialog.bounding_box()==size and close.bounding_box()==footer
        assert months.evaluate_all("""buttons=>new Set(buttons.map(b=>b.offsetLeft)).size===2 &&
            new Set(buttons.map(b=>b.offsetTop)).size===6""")
        expect(dialog.locator(".selected[aria-current=date].has-session.planned")).to_have_text("décembre")
        title.tap()
        expect(title).to_have_text("2021 – 2032")
        expect(months).to_have_count(12)
        expect(dialog.locator(".selected[aria-current=date].has-session.planned")).to_have_text("2026")
        assert dialog.bounding_box()==size
        page.locator("#calPrev").tap()
        expect(title).to_have_text("2009 – 2020")
        page.locator("#calNext").tap()
        expect(title).to_have_text("2021 – 2032")
        dialog.get_by_text("2026",exact=True).tap()
        expect(title).to_have_text("2026")
        page.locator("#calPrev").tap()
        expect(title).to_have_text("2025")
        expect(dialog.locator(".selected")).to_have_count(0)
        page.locator("#calNext").tap()
        expect(title).to_have_text("2026")
        close.tap()
        expect(dialog).to_be_hidden()
    page.evaluate("""App.openCalendarPicker({selectedDate:new Date(2026,11,1),resetMonth:true,
        onSelect:d=>window.chosen=d.getDate()})""")
    title.tap()
    expect(title).to_have_text("2026")
    page.locator("#calNext").tap()
    expect(title).to_have_text("2027")
    page.locator("#calNext").tap()
    expect(title).to_have_text("2028")
    dialog.get_by_text("février",exact=True).tap()
    expect(title).to_have_text("février 2028")
    assert page.evaluate("window.chosen===undefined")
    dialog.get_by_text("29",exact=True).tap()
    expect(dialog).to_be_hidden()
    assert page.evaluate("window.chosen===29")
    page.evaluate("""App.openCalendarPicker({selectedDate:new Date(2026,11,1),resetMonth:true,
        onSelect:d=>window.chosen=App.ymd(d)})""")
    dialog.locator('[data-date="2027-01-01"]').tap()
    expect(dialog).to_be_hidden()
    assert page.evaluate("window.chosen==='2027-01-01'")
    page.evaluate("App.openCalendarPicker({selectedDate:new Date(2027,0,1)})")
    expect(title).to_have_text("janvier 2027")
    close.tap()
    expect(dialog).to_be_hidden()
    page.evaluate("App.openCalendarPicker({selectedDate:new Date(2021,1,1),resetMonth:true})")
    expect(dialog.locator('[data-date]')).to_have_count(28)
    expect(dialog.locator('.outside-month')).to_have_count(0)
    close.tap()
    expect(dialog).to_be_hidden()
    page.evaluate("App.openVolume()")
    tags = page.locator("#volumeRangeTags")
    custom = tags.get_by_role("button", name="Calendrier")
    expect(tags.locator(".tag")).to_have_count(6)
    expect(tags.locator(".tag").last).to_have_accessible_name("Calendrier")
    expect(tags.locator(".tag").nth(4)).to_have_text("12 m.")
    confirm = dialog.locator("#calConfirm")
    def select(day):
        dialog.locator(f'[data-date="{day}"]').tap()
    custom.tap()
    expect(dialog).to_be_visible()
    expect(confirm).to_be_disabled()
    assert close.bounding_box()["x"] < confirm.bounding_box()["x"]
    select("2026-12-03")
    expect(confirm).to_be_disabled()
    title.tap()
    expect(title).to_have_text("2026")
    title.tap()
    expect(title).to_have_text("2021 – 2032")
    dialog.get_by_text("2026",exact=True).tap()
    dialog.get_by_text("novembre",exact=True).tap()
    select("2026-11-29")
    expect(dialog.locator('[aria-pressed=true]')).to_have_count(5)
    expect(dialog.locator('.outside-month.selected')).to_have_text('3')
    page.locator("#calNext").tap()
    expect(dialog.locator('[aria-pressed=true]')).to_have_count(4)
    expect(dialog.locator('.outside-month.in-period')).to_have_text('30')
    confirm.tap()
    expect(tags.locator(".period-caption")).to_have_text("29/11/2026 – 03/12/2026")
    custom.tap()
    select("2026-11-30")
    select("2026-12-02")
    expect(dialog.locator('.outside-month.selected')).to_have_text('30')
    expect(dialog.locator('.in-period')).to_have_text('1')
    expect(confirm).to_be_enabled()
    close.tap()
    expect(dialog).to_be_hidden()
    expect(tags.locator(".period-caption")).to_have_text("29/11/2026 – 03/12/2026")
    custom.tap()
    select("2026-12-02")
    select("2026-12-02")
    confirm.tap()
    expect(tags.locator(".period-caption")).to_have_text("02/12/2026")
    assert page.evaluate("App.activeDate.getDate()===21")
    tags.get_by_text("Sem",exact=True).tap()
    page.set_viewport_size({"width":390,"height":844})

def centered_period(root):
    assert root.locator(".period-caption").evaluate("""el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const box = el.parentElement.getBoundingClientRect();
        const text = range.getBoundingClientRect();
        return range.getClientRects().length === 1 && text.width <= box.width &&
            Math.abs(text.left + text.right - box.left - box.right) < 3;
    }""")


def statistics(page):
    page.goto("https://a0.invalid/")
    expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()
    page.evaluate("""async () => {
        localStorage.removeItem('volumeSettings');
        const date = App.today().toLocaleDateString('sv-SE');
        const set = (reps,weight,rpe) => ({done:true,reps,weight,rpe,rest:75});
        await db.put('exercises',{id:'stat-a',name:'Curl incliné aux haltères sur banc',muscle:'biceps'});
        await db.put('exercises',{id:'stat-b',name:'Rowing',muscle:'lats',secondaryMuscles:['biceps']});
        await db.put('exercises',{id:'stat-c',name:'Alterné',muscle:'biceps'});
        await db.put('exercises',{id:'stat-d',name:'Autre tirage',muscle:'lats',secondaryMuscles:['biceps']});
        for (const [id,sets] of [['stat-alpha',[set(8,20,7),set(5,25,6)]],['stat-bravo',[set(10,40,null)]]]) {
            await db.put('sessions',{id,date,exercises:[
                {exercise_id:'stat-a',sets},{exercise_id:'stat-b',sets:[set(5,15,8)]},
                ...['stat-c','stat-d'].map(exercise_id => ({exercise_id,sets:[set(5,10,id==='stat-alpha'?8:6)]}))
            ]});
        }
        await App.openVolume();
    }""")
    root = page.locator("#screenStatMuscles")
    links = root.locator(".analysis-link")
    expect(links.first).to_contain_text("Biceps")
    expect(page.locator("#analysisLibrary,#screenStatExercises")).to_have_count(0)
    expect(root.locator(".period-caption")).to_be_visible()
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":700})
        centered_period(root)
        assert root.evaluate("el=>el.scrollWidth<=el.clientWidth")
        assert links.evaluate_all("""cards => cards.length > 0 && cards.every(card => {
            const box = card.getBoundingClientRect();
            const lines = [...card.querySelectorAll('.analysis-result')];
            return lines.length === 2 && lines.every(line =>
                line.getBoundingClientRect().bottom <= box.bottom &&
                line.scrollWidth <= line.clientWidth + 1 &&
                line.querySelector('.analysis-goal').getBoundingClientRect().right <= box.right &&
                line.querySelector('.analysis-goal').textContent.startsWith('Objectif ') && !line.textContent.includes('%'));
        })""")
        assert root.locator("#volumeRangeTags .tag").evaluate_all(
            "xs=>xs.length===6 && xs.every(x=>x.offsetHeight>=44 && x.offsetWidth>=44)")
    links.first.tap()
    expect(page.locator("#navBack")).to_have_attribute("aria-label","Retour à Statistiques")
    expect(root.locator("#analysisPrev")).to_be_disabled()
    expect(links).to_have_count(4)
    expect(links.locator('.analysis-note')).to_have_text(['2 séances · 2 séries', '2 séances · 1 série'] * 2)
    expect(links.first).to_contain_text('2 séances · 2 séries')
    expect(root.locator('rect.stats-chart-bar')).to_have_count(1)
    root.locator(".analysis-card [data-value=sessions]").tap()
    expect(root.locator(".analysis-card .selected")).to_have_text("Séances")
    expect(root.locator('rect.stats-chart-bar')).to_have_count(1)
    expect(root.locator('.stats-chart-line')).to_have_count(0)
    root.locator("#volumeRangeTags [data-value='3 m.']").tap()
    expect(root.locator("#volumeRangeTags .selected")).to_have_text("3 m.")
    links.first.tap()
    expect(root.locator(".analysis-card .tag")).to_have_count(8)
    root.locator(".analysis-card [data-value=volume]").tap()
    expect(root.locator(".analysis-card .selected")).to_have_text("Volume")
    rows = root.locator(".analysis-session")
    expect(rows).to_have_count(2)
    root.locator(".analysis-card [data-value=setsWeek]").tap()
    expect(root.locator('rect.stats-chart-bar')).to_have_count(2)
    root.locator(".analysis-card [data-value=volume]").tap()
    expect(root.locator(".analysis-card .selected")).to_have_text("Volume")
    rows.first.locator(".analysis-expand").tap()
    expect(root.locator(".set-row")).to_have_count(1)
    assert rows.first.evaluate("""card=>{
        const cells=card.querySelectorAll('.analysis-facts > span'), row=card.querySelector('.set-row');
        const center=e=>e.getBoundingClientRect().left+e.getBoundingClientRect().width/2;
        return cells.length===6 && cells[0].textContent.startsWith('Séries') && row.offsetHeight<35 &&
            [...cells].every((c,i)=>Math.abs(center(c)-center(row.children[i]))<1)
    }""")
    points = root.locator(".stats-chart-point")
    expect(points).to_have_count(2)
    expect(root.locator(".analysis-change")).to_have_text("+240 kg vs séance préc.")
    assert points.first.evaluate("el=>el.cx.baseVal.value < 56")
    points.first.tap()
    expect(root.locator(".analysis-change")).to_have_text("Première mesure")
    expect(root.locator('.analysis-session.is-selected')).to_have_count(1)
    expect(rows.first.locator(".analysis-title")).to_have_text("160 kg")
    expect(root.locator(".set-row")).to_have_count(3)
    expect(root.locator(".set-row button")).to_have_count(0)
    root.locator(".analysis-card .meso-card__header").tap()
    expect(root.locator("#analysisPlot")).to_be_hidden()
    root.locator(".analysis-card [data-value=weight]").tap()
    expect(rows.first.locator(".analysis-title")).to_have_text("25 kg")
    rows.first.locator(".analysis-choice").tap()
    expect(root.locator(".set-row")).to_have_count(1)
    root.locator("#analysisNext").tap()
    expect(root.locator("#analysisUp")).to_contain_text("Alterné")
    expect(root.locator(".set-row")).to_have_count(0)
    expect(page.locator("#navBack")).to_have_attribute("aria-label","Retour")
    page.locator("#navBack").tap()
    expect(root.locator("#analysisUp")).to_contain_text("Biceps")
    root.locator("#analysisUp").tap()
    expect(root.locator("#volumeRangeTags .selected")).to_have_text("3 m.")


def future_statistics(page):
    page.goto("https://a0.invalid/")
    expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()
    page.evaluate("""async () => {
        App.today = () => new Date(2026,11,27);
        const sets = Array.from({length:10}, () => ({done:true, reps:8, weight:20, rpe:null}));
        await db.put('exercises',{id:'stat-date',name:'Curl test',muscle:'calves'});
        for (const date of ['2026-12-27','2026-12-28']) {
            await db.put('sessions',{id:'test-'+date,date,exercises:[{exercise_id:'stat-date',sets}]});
        }
        localStorage.setItem('volumeSettings', JSON.stringify({range:'custom',
            dates:['2026-12-21','2027-01-17'],items:{calves:{selected:true,targetSessions:2,targetSets:10}}}));
        localStorage.setItem('stats.1.metric','sets');
        localStorage.setItem('stats.2.metric','setsWeek');
        localStorage.setItem('stats.2.folded','false');
        await App.openVolume();
    }""")
    root = page.locator("#screenStatMuscles")
    expect(root.locator(".analysis-link").first).to_contain_text("Mollets")
    line = root.locator(".analysis-result").nth(1)
    expect(line.locator(":scope > *")).to_have_text(["10 séries","10 / semaine","Objectif 40"])
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":700})
        assert line.evaluate("el=>el.scrollWidth<=el.clientWidth && !el.textContent.includes('%')")
    root.locator(".analysis-link").first.tap()
    bars = root.locator("rect.stats-chart-bar")
    expect(bars).to_have_count(1)
    assert bars.first.evaluate("el=>el.x.baseVal.value < el.ownerSVGElement.viewBox.baseVal.width/2")
    root.locator(".analysis-link").first.tap()
    expect(root.locator(".analysis-session")).to_have_count(1)
    expect(bars).to_have_count(1)
    assert page.evaluate("""() => {
        App.today = () => new Date(2026,11,23);
        const week = App.analysisWindow({type:'week'});
        const month = App.analysisWindow({type:'month'});
        const future = App.periodWindow(['2026-12-24','2026-12-30']);
        const summary = App.components.volumeSummary('',{sets:6,sessions:1},{targetSets:10,targetSessions:2},week);
        const values = [...summary.lastChild.children].map(el=>el.textContent);
        return week.observedDays===3 && week.days===7 && month.days===31 && month.observedDays===23
            && future.observedDays===0 && values.join('|')==='6 séries|6 / semaine|Objectif 10';
    }""")
    root.locator('#volumeRangeTags [data-value=Sem]').tap()
    expect(root.locator('.period-caption')).to_have_text('21/12/2026 – 27/12/2026')
    expect(root.locator(".analysis-session")).to_have_count(0)
    page.evaluate("""async () => {
        const settings = JSON.parse(localStorage.getItem('volumeSettings'));
        settings.dates = ['2026-12-24','2026-12-27'];
        settings.range = 'custom';
        localStorage.setItem('volumeSettings', JSON.stringify(settings));
        await App.openVolume();
    }""")
    root.locator('.analysis-link').first.tap()
    expect(root.locator('#analysisPlot')).to_be_visible()
    expect(root.locator('.stats-chart-point')).to_have_count(0)
    expect(root.locator('.analysis-link')).to_have_count(0)
    page.evaluate("""async () => {
        App.today = () => new Date(2026,11,27);
        await App.openExerciseRead({currentId:'stat-date',callerScreen:'screenExercises',tab:'stats'});
    }""")
    embedded = page.locator('#execEditTabStats')
    expect(embedded.locator('.period-caption')).to_be_visible()
    centered_period(embedded)
    embedded.locator('[data-value=setsWeek]').tap()
    expect(embedded.locator('rect.stats-chart-bar')).to_have_count(1)
    expect(embedded.locator('.stats-subtitle')).to_contain_text('10 séries')
    expect(embedded.locator('.analysis-change')).to_have_text('Sans semaine comparable')
    assert embedded.locator('.stats-axis-line').first.evaluate("el=>el.x1.baseVal.value < 56")


def session_analysis(page):
    page.goto("https://a0.invalid/")
    expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()
    page.evaluate("""async () => {
        App.today=()=>new Date(2026,11,28)
        App.activeDate=App.today()
        const set=(weight,reps,rpe=8,done=true)=>({weight,reps,rpe,done})
        const ex=(id,sets)=>({exercise_id:id,exercise_name:id,sets})
        for (const [offset,location,sets] of [
            [-14,'gym',[set(15,18,5),set(50,9),set(40,8)]],
            [-3,'gym',[set(99,12,6)]],
            [-7,'home',[set(55,6),set(40,8)]],
            [0,'gym',[set(20,15,5),set(30,12,6),set(60,10),set(40,10),set(100,10,9,false)]],
            [1,'gym',[set(90,10)]]]) {
            const date=App.sessionISO(App.addDays(App.activeDate,offset))
            const exercises=[ex('Développé couché',sets)]
            if(!offset) exercises.unshift(ex('Curl incliné',[set(12,10,7)]),ex('Échauffement',[set(8,10,6)]))
            await db.saveSession({date,location,exercises})
        }
        await App.renderSession()
    }""")
    analysis = page.locator('#screenSessions .session-comments-header > #sessionAnalysis')
    expect(analysis).to_have_accessible_name('Analyse de la séance · 3 records')
    for width in WIDTHS:
        page.set_viewport_size({'width':width,'height':700})
        date_button = page.locator('#btnDateNav')
        assert abs(date_button.bounding_box()['width'] - width * .4) < 1
        assert date_button.evaluate('el => el.scrollWidth <= el.clientWidth + 1')
        box = analysis.bounding_box()
        assert box['width'] >= 44 and box['height'] >= 44
        more = page.locator('#sessionAnalysis + #btnSessionEditFull').bounding_box()
        assert more['width'] >= 44 and more['height'] >= 44
        assert abs(box['y'] - more['y']) <= 1
        assert box['x'] + box['width'] <= more['x'] and more['x'] + more['width'] <= width
        comments = page.locator('#btnSessionComments').bounding_box()
        assert comments['width'] >= 44 and comments['x'] + comments['width'] <= box['x']
    expect(page.locator('#dlgSessionEditor #sessionAnalysis')).to_have_count(0)
    analysis.tap()
    dialog = page.locator('#dlgSessionAnalysis')
    expect(dialog).to_be_visible()
    cards=dialog.locator('article')
    expect(cards).to_have_count(2)
    expect(cards.first).to_contain_text('Développé couché')
    expect(cards.first.locator('.report-medal')).to_have_count(3)
    expect(cards.first).to_contain_text('En progression')
    expect(cards.last).to_contain_text('Première séance')
    expect(cards.last.locator('.report-medal')).to_have_count(0)
    expect(dialog.locator('.report-totals')).to_contain_text('3 séries efficaces')
    cards.first.locator('button').tap()
    expect(cards.first.locator('button')).to_have_attribute('aria-expanded','true')
    expect(cards.first).to_contain_text('60 kg (+5 kg)')
    expect(cards.first).to_contain_text('21 déc 26')
    expect(cards.first).to_contain_text('55 kg × 6 rép. → 60 kg × 10 rép.')
    expect(cards.first).to_contain_text('40 kg × 8 rép. → 40 kg × 10 rép.')
    expect(cards.first).not_to_contain_text('N° 3')
    for width in WIDTHS:
        page.set_viewport_size({'width':width,'height':700})
        assert dialog.locator('.modal-body').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    dialog.get_by_role('button',name='Fermer').tap()
    expect(dialog).to_be_hidden()
    expect(page.locator('#screenSessions')).to_be_visible()

    for offset, label in [(-14,'Sans comparaison'), (1,None), (0,'3 records')]:
        page.evaluate("async n=>{App.activeDate=App.addDays(App.today(),n); await App.renderSession()}", offset)
        if label:
            expect(analysis).to_be_enabled()
            expect(analysis).to_have_accessible_name('Analyse de la séance · ' + label)
        else:
            expect(analysis).to_be_disabled()

    page.evaluate("async ()=>{App.activeDate=App.addDays(App.today(),-3); await App.renderSession()}")
    analysis.tap()
    expect(dialog).to_contain_text('Aucune série efficace à cette date.')
    dialog.get_by_role('button',name='Fermer').tap()
    page.evaluate("async ()=>{App.activeDate=App.today(); await App.renderSession()}")

    # Un ancien maximum évite de confondre tendance et record.
    for reps, label, icon in [([10,10],'Stable','ChartLine'), ([11,10],'En progression','ArrowUp'),
                              ([9,10],'En recul','ArrowDown'), ([11,9],'Résultats mixtes','ChartLine')]:
        page.evaluate("""async reps => {
            for (const [offset,values] of [[-2,[15,15]],[-1,[10,10]],[0,reps]]) {
                const date=App.sessionISO(App.addDays(App.today(),offset))
                const sets=values.map(reps=>({weight:25,reps,rpe:8,done:true}))
                await db.saveSession({date,exercises:[{exercise_id:'Row',exercise_name:'Row',sets}]})
            }
            await App.renderSession()
        }""", reps)
        expect(analysis).to_have_accessible_name('Analyse de la séance · ' + label)
        assert analysis.evaluate('(el,icon)=>el.firstElementChild.isEqualNode(A0Icons.icon(icon))', icon)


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
        press_feedback(page)
        action_badges(page)
        navigation(page)
        library_selector(page)
        session_dialogs(page)
        note_dialogs(page)
        dialogs(page)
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
            title:'Suppression',message:'Test',variant:'danger',confirmLabel:'Supprimer',icon:'Trash2'})}""")
        expect(page.locator("#dlgConfirm .danger")).to_have_text("Supprimer")
        expect(page.locator("#dlgConfirm .confirm-illustration")).to_have_css("opacity", "0.65")
        expect(page.locator("#dlgConfirm .confirm-disc")).to_have_count(0)
        expect(page.locator("#dlgConfirm .delete-disc")).to_have_css("background-color","rgb(139, 0, 0)")
        expect(page.locator("#dlgConfirm .minor")).to_have_text("Annuler")
        page.keyboard.press("Escape")
        page.evaluate("()=>{App.components.confirmDialog.alert({message:'Test'})}")
        expect(page.locator("#dlgConfirm .minor")).to_be_visible()
        expect(page.locator("#dlgConfirm .major")).to_have_text("Confirmer")
        page.locator("#dlgConfirm .major").click()
        calendar(page)
        series_keyboard(page)
        statistics(page)
        future_statistics(page)
        session_analysis(page)
        assert not errors, errors
        from check_update import check_update
        check_update(browser)
        browser.close()
    print("A0 · interactions et dimensions vérifiées", WIDTHS)

if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Exécuter sans -O pour conserver les assertions")
    main()
