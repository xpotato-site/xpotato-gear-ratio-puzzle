const assert=require('node:assert/strict');
const test=require('./portable-browser.cjs');
const root=process.argv[2];
test(root,async page=>{
  const check=page.locator('#check'),reset=page.locator('#reset'),feedback=page.getByRole('status');
  const press=k=>page.keyboard.press(k);
  async function tabTo(loc) {
    for(let i=0;i<35;i++){
      if(await loc.evaluate(e=>e===document.activeElement))return;
      await press('Tab');
    }
    assert.fail('untabbable '+await loc.evaluate(e=>e.id));
  }
  async function invoke(loc){await tabTo(loc);await press('Enter');}
  async function selectRadio(group,to){
    const r=page.locator('input[name="'+group+'"]:checked');
    const values=await page.locator('input[name="'+group+'"]').evaluateAll(ns=>ns.map(n=>n.value));
    const from=values.indexOf(await r.inputValue());
    const dest=values.indexOf(to);
    assert.ok(dest>=0);
    if(dest===from)return;
    await tabTo(r);
    for(let i=0;i<Math.abs(dest-from);i++)await press(dest>from?'ArrowRight':'ArrowLeft');
    assert.equal(await page.locator('input[name="'+group+'"]:checked').inputValue(),to);
  }
  const bounds=await check.boundingBox();assert.ok(bounds.width>=44&&bounds.height>=44);
  assert.equal(await feedback.getAttribute('aria-live'),'polite');
  const successes=[];
  for(const [id,input,output,layout] of [['01','16','32','direct'],['02','20','40','idler'],['03','30','20','idler']]){
    await invoke(page.locator('#puzzle-'+id));
    await invoke(check);
    assert.match(await feedback.innerText(),/速さが違います/);
    await selectRadio('input',input);
    await selectRadio('output',output);
    if(id!=='01'){
      await invoke(check);assert.match(await feedback.innerText(),/速さは一致/);assert.match(await feedback.innerText(),/向きが違います/);
    }
    await selectRadio('layout',layout);
    await invoke(check);
    assert.match(await feedback.innerText(),/正解/);
    assert.match(await feedback.innerText(),/向きは一致/);
    assert.match(await feedback.innerText(),/約分/);
    if(layout==='idler')assert.match(await page.locator('#train-description').innerText(),/中間は18歯、反時計回り/);
    const hint=page.locator('#hint summary');await invoke(hint);assert.equal(await page.locator('#hint').getAttribute('open'),'');
    await invoke(reset);assert.match(await feedback.innerText(),/初期状態/);assert.equal(await page.locator('#hint').isVisible(),false);
    successes.push(id);
  }
  assert.match(await page.locator('#progress-text').textContent(),/3\s*\/\s*3/);
  await page.reload();
  assert.match(await page.locator('#progress-text').textContent(),/0\s*\/\s*3/);
  return {successes,reloadCleared:true,keyboard:'Tab/Arrow/Enter',directionMismatchIndependent:true};
}).catch(e=>{console.error(e.stack);process.exitCode=1;});
