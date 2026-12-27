"""Coach — origine isolée et dépôt entièrement simulé."""
import base64
import json
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from check_mobile import local_only, WIDTHS


def check_coach(browser):
    page = browser.new_page(viewport={"width":390,"height":844},service_workers="block",has_touch=True)
    page.set_default_timeout(4500)
    page.route("**/*",local_only)
    errors, writes = [], []
    page.on("pageerror",lambda e: errors.append(str(e)))
    private = True
    def github(route):
        req = route.request
        path = urlsplit(req.url).path.split('A0-Data')[-1]
        if not path:
            return route.fulfill(json={"private":private,"id":1503537708})
        assert private
        if req.method == 'PUT':
            payload = req.post_data_json
            data = json.loads(base64.b64decode(payload['content']))
            assert path == '/contents/checkins/'+data['date']+'.json' and payload['branch']=='main'
            if writes:
                assert payload['sha']=='v1'
                return route.fulfill(status=409,json={})
            assert 'sha' not in payload
            writes.append(data)
            return route.fulfill(json={"content":{"sha":"v1"}})
        if path.endswith('.json'):
            if not writes or not path.endswith(writes[0]['date']+'.json'):
                return route.fulfill(status=404,json={})
            return route.fulfill(json={"sha":"v1","content":base64.b64encode(json.dumps(writes[0]).encode()).decode()})
        route.fulfill(json=[])
    page.route("https://api.github.com/**",github)
    page.goto("https://a0.invalid/")
    expect(page.locator("#screenSessions .day-cell.selected").first).to_be_visible()
    page.evaluate("""() => new Promise(resolve=>{
        const req=indexedDB.open('A0-sync',1)
        req.onsuccess=()=>{
            const tx=req.result.transaction('settings','readwrite')
            tx.objectStore('settings').put({token:'fake',auto:false,from:''},'github')
            tx.oncomplete=()=>resolve()
        }
    })""")
    page.locator('#navMenu').tap()
    page.locator('#tabCoach').tap()
    page.locator('.coach-tabs [data-view=questionnaire]').tap()
    def open_section(section):
        page.locator('[aria-controls=checkin-'+section+']').tap()
    def mark(section,value):
        page.locator('#checkin-'+section+' [data-value="'+str(value)+'"]').first.tap()
    expect(page.locator('#checkin-sommeil .selected')).to_have_count(0)
    mark('sommeil',0)
    before=page.locator("#checkin-sommeil").element_handle()
    page.locator('#coachRefresh').tap()
    page.wait_for_function("el=>!el.isConnected",arg=before)
    expect(page.locator('#checkin-sommeil .selected')).to_have_text('0')
    def scale(section):
        cells=page.locator('#checkin-'+section+' .rating-scale .tag')
        expect(cells.first).to_be_visible()
        assert cells.evaluate_all("""tags=>{
            const r=tags.map(t=>t.getBoundingClientRect())
            return r.length===11 && r.every((v,i)=>Math.abs(v.width-r[0].width)<0.1 &&
                v.width>=44 && v.height>=44 && v.top===r[i<6?0:6].top) && r[6].top>r[0].top
        }"""),section
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":844})
        scale('sommeil')
        scale('fatigue')
    page.set_viewport_size({"width":390,"height":844})
    mark('fatigue',6)
    open_section('pain')
    open_section('genou')
    mark('genou',3)
    mark('genou','Gauche')
    mark('genou','nouvelle')
    for width in WIDTHS:
        page.set_viewport_size({'width':width,'height':844})
        scale('genou')
    page.set_viewport_size({'width':390,'height':844})
    page.locator('#checkin-genou [data-tag-mode=multi] .tag').first.tap()
    expect(page.locator('#checkin-genou [data-tag-mode=multi] .selected')).to_have_count(1)
    assert page.locator('#coachBody .modal-body').evaluate('e=>e.scrollHeight<=e.clientHeight+1')
    page.locator('#checkin-genou textarea').fill('Escalier')
    page.get_by_role('button',name='Zone suivante').tap()
    expect(page.locator('#checkin-hanche')).to_be_visible()
    expect(page.get_by_role('button',name='Zone suivante')).to_be_disabled()
    page.get_by_role('button',name='Zone précédente').tap()
    expect(page.locator('#checkin-genou')).to_be_visible()
    expect(page.locator('#checkin-genou textarea')).to_have_value('Escalier')
    page.get_by_text('Toutes les zones',exact=True).tap()
    expect(page.locator('#checkin-pain')).to_be_visible()
    page.get_by_text('Aucune douleur ailleurs',exact=True).tap()
    page.locator('#coachBody dialog [data-action=cancel]').tap()
    open_section('days')
    expect(page.locator('#checkin-days')).to_be_visible()
    for width in WIDTHS:
        page.set_viewport_size({"width":width,"height":844})
        assert page.locator('.coach-wrap').evaluate('e=>e.scrollWidth<=e.clientWidth'),width
    for i in range(7):
        page.locator('.checkin-grid input[type=radio]').nth(5*i+(4 if i<6 else 0)).tap()
    page.locator('.checkin-grid input[type=checkbox]').first.tap()
    expect(page.locator('.checkin-grid input[type=checkbox]').last).to_be_disabled()
    page.locator('#coachBody dialog [data-action=cancel]').tap()
    send=page.get_by_text('Valider et synchroniser',exact=True)
    open_section('activity')
    amounts=page.locator('#checkin-activity input')
    amounts.first.fill('45')
    amounts.last.fill('0')
    page.locator('#coachBody dialog [data-action=cancel]').tap()
    send.tap()
    assert page.locator('.coach-tabs [data-view=progress]').count()==0
    expect(page.get_by_text('Questionnaire disponible pour le coach.')).to_be_visible()
    assert writes[0]['marcheMinutes']==45 and writes[0]['cardioMinutes']==0
    assert writes[0]['sommeil']==0 and writes[0]['planning'][0]['salle']
    assert 'Escalier' in writes[0]['douleurs']['genou']['note']
    assert 'Certains mouvements spécifiques' in writes[0]['douleurs']['genou']['note']
    assert writes[0]['douleurs']['hanche']['intensite']==0
    before=page.locator("#checkin-sommeil").element_handle()
    page.locator('#coachRefresh').tap()
    page.wait_for_function("el=>!el.isConnected",arg=before)
    expect(page.get_by_text('Validé · 17/17 réponses')).to_be_visible()
    mark('sommeil',9)
    send.tap()
    page.locator('#dlgConfirm .danger').tap()
    expect(page.get_by_text('Envoi non confirmé.',exact=False)).to_be_visible()
    assert len(writes)==1 and not errors,errors
    private=False
    assert page.evaluate("()=>App.readCoach(null,'checkins').then(()=>false,()=>true)")
    # Previous Sunday, legacy format. Free comments must not carry over.
    page.evaluate("""() => {
        for(const k of Object.keys(localStorage)) if(k.startsWith('a0.coach.draft.')) localStorage.removeItem(k);
        let current;
        App.readCoach=async (date,folder,versioned)=>{
            if (versioned) { current=date; return null }
            const prior=new Date(Date.parse(current)-7*86400000).toISOString().slice(0,10)
            if(!date) return [{type:'file',name:prior+'.json'}]
            if(date!==prior) return null
            return {date,sommeil:0,fatigue:5,commentaire:'Ancienne remarque',
                douleurs:{genou:{intensite:3,evolution:'stable',note:'Côté : gauche. Contextes : Au repos ou la nuit. Précisions : Test'}},
                disponibilites:'Lun. 21 : 90 min, salle/extérieur oui ; Mar. 22 : Non'}
        }
    }""")
    page.locator('#coachRefresh').tap()
    expect(page.get_by_text('Prérempli avec',exact=False)).to_be_visible()
    expect(page.locator('#checkin-sommeil .selected')).to_have_text('0')
    expect(page.locator('#checkin-genou textarea')).to_have_value('')
    expect(page.locator('#checkin-genou [data-tag-mode=multi] .tag').last).to_have_attribute('aria-pressed','true')
    expect(page.locator('#checkin-comment textarea')).to_have_value('')
    expect(page.locator('.checkin-grid input[type=radio]').nth(4)).to_be_checked()
    expect(page.locator('.checkin-grid input[type=checkbox]').first).to_be_checked()
    expect(page.locator('.checkin-grid input[type=radio]').nth(5)).to_be_checked()
    page.locator('#coachBody select').select_option(index=1,force=True)
    expect(page.get_by_text('Ancienne remarque')).to_be_visible()
    assert not errors,errors
    page.evaluate("""async()=>{
        const dates=['2020-12-28','2020-12-29','2020-12-30','2020-12-31','2021-01-01','2021-01-02','2021-01-03'];
        const demo={date:dates[0],period:'Semaine test',sessions:1,sets:2,summary:'Exemple',observations:['Analyse'],
            cycle:{phase:'Repérage',focus:'Régularité'},goals:[{label:'Dos',baseline:'A',current:'B',target:'C',next:'D'}],
            signals:[{label:'Charge',level:'gray',text:'Donnée absente'}],
            actions:dates.map(date=>({date,title:'Séance',minutes:20,text:'Facile',short:'Option',
                exercises:[{name:'Tirage',exercise_id:'demo',dose:'2 × 8'}]}))};
        await db.saveSession({id:'20201228',date:dates[0],exercises:[{exercise_id:'demo',sets:[{done:true},{done:false}]}]});
        App.readCoach=async date=>date?demo:[{name:demo.date+'.json',type:'file'}];
        App.openCoach();
    }""")
    expect(page.get_by_text('Charge · ⚪ À préciser')).to_be_visible()
    page.get_by_text('Voir ma semaine').tap()
    days=page.locator('#coachBody [aria-expanded]')
    expect(days).to_have_count(7)
    expect(page.get_by_text('Séries enregistrées dans A0 ce jour · 1')).to_be_visible()
    days.last.tap()
    expect(days.last).to_have_attribute('aria-expanded','true')
    for width in WIDTHS:
        page.set_viewport_size({'width':width,'height':844})
        assert page.locator('.coach-wrap').evaluate('e=>e.scrollWidth<=e.clientWidth'),width
    page.evaluate("""()=>{
        App.readCoach=async date=>date?{date,period:'Bilan anticipé',summary:'Ancien',sessions:1,sets:1,
          actions:[{title:'Test',text:'Ancienne action'}],observations:['Test']}:[{name:'2020-12-28.json',type:'file'}];
        App.openCoach();
    }""")
    expect(page.get_by_text('Bilan anticipé · à confirmer lundi')).to_be_visible()
    page.get_by_text('Voir le plan d’action').tap()
    expect(page.get_by_text('Ancienne action',exact=True)).to_be_visible()
    assert not errors,errors
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("A0_CHROMIUM"))
        check_coach(browser)
        browser.close()
