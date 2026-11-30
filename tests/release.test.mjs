import test from "node:test";
import assert from "node:assert/strict";
import { releasePlan, testsAbwarten, tagSicherstellen, releaseVeroeffentlichen } from "../scripts/release-plan.mjs";
const eingabe={version:"0.2.0\n",changelog:"# Änderungen\n\n## Unveröffentlicht\n\n## [0.2.0] - 2026-11-30\n\n### Neu\n- Vorschau.\n\n## [0.1.0] - 2026-01-01\nAlt.\n",
  ref:"refs/heads/main",commit:"a".repeat(40),repository:"reinickenico-jpg/Poker-Tool"};
const plan=releasePlan(eingabe), bytes=Buffer.from("synthetisches ZIP"), digest="sha256:"+"d".repeat(64);
const bodyMitIdentitaet=(d=digest)=>plan.body+'\n\n<!-- poker-labor-asset:'+JSON.stringify({name:plan.assetName,size:bytes.length,digest:d})+' -->';
const asset={id:7,name:plan.assetName,state:"uploaded",size:bytes.length,digest};
const entwurf={id:3,tag_name:plan.tag,body:bodyMitIdentitaet(),draft:true,prerelease:true,assets:[],html_url:"https://example.org/release"};
const gruen={id:10,head_sha:plan.commit,event:"push",head_branch:"main",status:"completed",conclusion:"success"};

test("Release-Metadaten stammen aus VERSION und genau ihrem Changelog-Abschnitt",()=>{
  assert.equal(plan.tag,"v0.2.0");assert.equal(plan.prerelease,true);assert.match(plan.body,/Vorschau/);
  assert.doesNotMatch(plan.body,/Unveröffentlicht|2026-01-01/);assert.ok(plan.body.includes(plan.marker));
  assert.throws(()=>releasePlan({...eingabe,version:"1.0.0"}),/0.x/);
  assert.throws(()=>releasePlan({...eingabe,version:"0.02.0"}),/0.x/);
  assert.throws(()=>releasePlan({...eingabe,ref:"refs/tags/v0.1.0"}),/Ref/);
  assert.throws(()=>releasePlan({...eingabe,ref:"refs/heads/release/0.2.0"}),/Ref/);
  assert.throws(()=>releasePlan({...eingabe,changelog:"## Unveröffentlicht\n- Neu"}),/Changelog/);
});
test("Veröffentlichung wartet auf main-Push-Prüfungen exakt ihres Commits",async()=>{
  let calls=0,pausen=0;
  const api=async()=>({workflow_runs:++calls===1?[{...gruen,head_sha:"b".repeat(40)},{...gruen,event:"pull_request"}]:[gruen]});
  const run=await testsAbwarten({api,plan,warten:async()=>pausen++,versuche:2});
  assert.equal(run.head_sha,plan.commit);assert.equal(calls,2);assert.equal(pausen,1);
});
test("Neuester fehlgeschlagener Tests-Lauf und Timeout verhindern Freigabe",async()=>{
  await assert.rejects(testsAbwarten({plan,api:async()=>({workflow_runs:[gruen,{...gruen,id:11,conclusion:"failure"}]}),warten:async()=>{},versuche:1}),/nicht erfolgreich/);
  await assert.rejects(testsAbwarten({plan,api:async()=>({workflow_runs:[]}),warten:async()=>{},versuche:1}),/Kein grüner/);
});
test("Release erzeugt einen annotierten Tag und verifiziert sein Commitziel",async()=>{
  const calls=[];let da=false;
  const ref={object:{type:"tag",sha:"b".repeat(40)}};
  const tag={sha:ref.object.sha,tag:plan.tag,object:{type:"commit",sha:plan.commit}};
  const api=async(method,path,body)=>{calls.push([method,path,body]);
    if(method==="GET"&&path.startsWith("/git/ref/"))return da?ref:null;
    if(method==="POST"&&path==="/git/tags"){assert.equal(body.type,"commit");assert.equal(body.object,plan.commit);return tag;}
    if(method==="POST"&&path==="/git/refs"){assert.equal(body.sha,tag.sha);da=true;return ref;}
    if(method==="GET"&&path.startsWith("/git/tags/"))return tag;
    throw new Error("Unerwarteter Aufruf");};
  await tagSicherstellen(api,plan);await tagSicherstellen(api,plan);
  assert.equal(calls.filter(c=>c[0]==="POST").length,2);
});
test("Vorhandene Lightweight- oder fremde Tags werden nie verschoben",async()=>{
  for(const typ of["commit","tag"]){let writes=0;
    const api=async(method,path)=>{if(method!=="GET")writes++;return path.startsWith("/git/ref/")?{object:{type:typ,sha:"b".repeat(40)}}:{tag:plan.tag,object:{type:"commit",sha:"c".repeat(40)}};};
    await assert.rejects(tagSicherstellen(api,plan),/nicht annotiert|anderen Release/);assert.equal(writes,0);
  }
});
test("Create-Ref-Rennen wird nur bei anschließend passender Identität akzeptiert",async()=>{
  let reads=0;
  const api=async(method,path)=>{
    if(method==="GET"&&path.startsWith("/git/ref/"))return ++reads===1?null:{object:{type:"tag",sha:"b".repeat(40)}};
    if(method==="POST"&&path==="/git/tags")return{sha:"b".repeat(40)};
    if(method==="POST")throw Object.assign(new Error("exists"),{status:422});
    return{tag:plan.tag,object:{type:"commit",sha:plan.commit}};};
  await tagSicherstellen(api,plan);assert.equal(reads,2);
});
test("Berechtigungs- und Netzwerkfehler sind kein fehlender Tag",async()=>{
  for(const status of[403,500]){let calls=0;
    await assert.rejects(tagSicherstellen(async()=>{calls++;throw Object.assign(new Error("API-Fehler"),{status});},plan),/API-Fehler/);
    assert.equal(calls,1);
  }
});
test("Neuer Release bleibt bis zum vollständigen Upload ein Draft und keine Latest-Version",async()=>{
  const calls=[];
  const api=async(method,path,body)=>{calls.push([method,path,body]);
    if(method==="GET")return path.startsWith("/releases?")?[]:null;
    if(method==="POST"){assert.equal(body.draft,true);assert.equal(body.prerelease,true);assert.equal(body.make_latest,"false");assert.match(body.body,/poker-labor-asset:/);return{...entwurf,body:body.body};}
    assert.equal(method,"PATCH");assert.equal(body.draft,false);assert.equal(body.prerelease,true);assert.equal(body.make_latest,"false");return{...entwurf,draft:false};};
  const result=await releaseVeroeffentlichen({api,plan,bytes,digest,hochladen:async()=>{assert.equal(calls.at(-1)[0],"POST");return asset;}});
  assert.equal(result.wiederverwendet,false);assert.equal(calls.at(-1)[0],"PATCH");
});
test("Wiederholung setzt vorhandenen Draft fort und ersetzt kein fertiges Asset",async()=>{
  let uploads=0,writes=0;
  const alt="sha256:"+"e".repeat(64);
  const api=async(method)=>{if(method==="GET")return{...entwurf,body:bodyMitIdentitaet(alt),assets:[{...asset,digest:alt}]};writes++;return{...entwurf,draft:false};};
  await releaseVeroeffentlichen({api,plan,bytes,digest,hochladen:async()=>uploads++});
  assert.equal(uploads,0);assert.equal(writes,1);
});
test("Bereits veröffentlichter vollständiger Release ist unveränderlicher No-op",async()=>{
  let calls=0;
  const r=await releaseVeroeffentlichen({plan,bytes,digest,hochladen:async()=>assert.fail("Kein Ersatzupload"),api:async(method)=>{
    calls++;assert.equal(method,"GET");return{...entwurf,draft:false,assets:[asset]};}});
  assert.equal(r.wiederverwendet,true);assert.equal(calls,1);
});
test("Fehlerhafter Upload veröffentlicht keinen Draft und löscht kein fertiges Asset",async()=>{
  for(const fehlerAsset of[{...asset,size:1},{...asset,digest:"sha256:falsch"}]){
    let writes=0;await assert.rejects(releaseVeroeffentlichen({plan,bytes,digest,hochladen:async()=>fehlerAsset,
      api:async(method)=>{if(method!=="GET")writes++;return entwurf;}}),/stimmt nicht/);assert.equal(writes,0);
  }
});
test("Nicht per Tag sichtbarer Draft wird paginiert gefunden und weitergeführt",async()=>{
  const pages=[],writes=[];
  const api=async(method,path)=>{
    if(method==="GET"&&path.startsWith("/releases/tags/"))return null;
    if(method==="GET"&&path.startsWith("/releases?")){
      pages.push(path);return pages.length===1?Array.from({length:100},(_,i)=>({tag_name:"anderer-"+i})):[entwurf];
    }
    writes.push(method);assert.equal(method,"PATCH");return{...entwurf,draft:false};
  };
  await releaseVeroeffentlichen({api,plan,bytes,digest,hochladen:async()=>asset});
  assert.equal(pages.length,2);assert.deepEqual(writes,["PATCH"]);
});
test("Mehrdeutige Drafts werden vor Änderungen abgelehnt",async()=>{
  let writes=0;
  await assert.rejects(releaseVeroeffentlichen({plan,bytes,digest,hochladen:async()=>assert.fail(),api:async(method,path)=>{
    if(method!=="GET")writes++;return path.startsWith("/releases/tags/")?null:[entwurf,{...entwurf,id:4}];
  }}),/Mehrere Drafts/);assert.equal(writes,0);
});
test("Wiederholung entfernt nur einen unvollständigen Upload im eigenen Draft",async()=>{
  const writes=[];
  const api=async(method,path)=>{
    if(method==="GET")return{...entwurf,assets:[{...asset,state:"starter",size:0}]};
    writes.push([method,path]);return method==="PATCH"?{...entwurf,draft:false}:null;
  };
  await releaseVeroeffentlichen({api,plan,bytes,digest,hochladen:async()=>asset});
  assert.deepEqual(writes,[["DELETE","/releases/assets/7"],["PATCH","/releases/3"]]);
});
test("Ein zuvor verworfener Upload wird auch beim Rerun niemals veröffentlicht",async()=>{
  for(const fehlerAsset of[{...asset,size:1},{...asset,digest:"sha256:"+"f".repeat(64)}]){
    let draft={...entwurf},patches=0;
    const api=async(method)=>{assert.equal(method,"GET");return draft;};
    const args={api,plan,bytes,digest,hochladen:async()=>{draft={...draft,assets:[fehlerAsset]};return fehlerAsset;}};
    await assert.rejects(releaseVeroeffentlichen(args),/stimmt nicht/);
    await assert.rejects(releaseVeroeffentlichen({...args,api:async(method)=>{if(method==="PATCH")patches++;return draft;}}),/stimmt nicht/);
    assert.equal(patches,0);
  }
});
test("Neuer Build nach unterbrochenem Upload speichert Identität vor erneutem Upload",async()=>{
  let draft={...entwurf,body:bodyMitIdentitaet("sha256:"+"e".repeat(64))},gespeichert=false;
  const api=async(method,path,body)=>{
    if(method==="GET")return draft;
    assert.equal(method,"PATCH");
    if(body.body){draft={...draft,body:body.body};assert.ok(body.body.includes(digest));gespeichert=true;return draft;}
    assert.ok(gespeichert);return{...draft,draft:false};
  };
  await releaseVeroeffentlichen({api,plan,bytes,digest,hochladen:async()=>{assert.ok(gespeichert);return asset;}});
});
