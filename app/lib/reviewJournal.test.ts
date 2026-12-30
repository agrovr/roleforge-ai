import assert from "node:assert/strict";
import {test} from "node:test";
import {decisions, guidance, initial, jobEvidence, jobRequirement, readJournal, record, reviewKey, revision, storeJournal} from "./reviewJournal";
import {passages, changedPassages, reviewedText} from "./studioEdits";

const old = "Maya\nEXPERIENCE\n- Tested Figma flows with customers.\n- Prepared the engineering handoff.";
const draft = "Maya\nEXPERIENCE\n- Tested two Figma flows with customers.\n- Prepared the final engineering handoff.";
const parts = passages(old,draft);

test("review independent bullet edits without moving an experience boundary", () => {
  assert.equal(changedPassages(parts).length,2);
  assert.equal(reviewedText(parts,["keep","apply"]),old.replace("the engineering","the final engineering"));
  const moved = passages(old, "Maya\nEXPERIENCE\n- Prepared the final engineering handoff.\n- Tested two Figma flows with customers.");
  assert.equal(changedPassages(moved).length,1);
  assert.equal(reviewedText(moved,["keep"]),old);
});

test("individual rewrites, undo, redo and branching never change the base", () => {
  const a = record(initial,1,"keep");
  const b = record(a,0,{custom:"- Tested customer flows."});
  assert.equal(reviewedText(parts,decisions(b,2)),old.replace("- Tested Figma flows with customers.","- Tested customer flows."));
  const undo = {...b,cursor:1};
  assert.deepEqual(decisions(undo,2),[undefined,"keep"]);
  assert.deepEqual(decisions({...undo,cursor:2},2),decisions(b,2));
  const changed = record(undo,1,"apply");
  assert.equal(changed.steps.length,2);
  assert.equal(reviewedText(parts,decisions(changed,2)),draft);
  assert.equal(reviewedText(parts,[]),draft);
});

test("resume only under the same scope, run and revision, detect stale tab writes", async () => {
  const data = new Map<string,string>();
  const local = {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}};
  const key=reviewKey("account1","run"),version=await revision(parts),log=record(initial,0,"apply");
  const raw=storeJournal(local,key,version,null,log);
  assert.equal(raw.includes("Maya"),false);
  assert.deepEqual(readJournal(raw,version,2),log);
  assert.equal(local.getItem(reviewKey("account2","run")),null);
  assert.equal(local.getItem(reviewKey("account1","copy")),null);
  assert.equal(reviewKey(undefined,"run"),"");
  assert.equal(reviewKey("offline","run"),"");
  const other=await revision(passages(old,draft+"!"));
  assert.throws(()=>readJournal(raw,other,2));
  assert.throws(()=>storeJournal(local,key,version,null,initial));
  assert.equal(local.getItem(key),raw);
});

test("reject malformed and invalid review data, including out of range indices", () => {
  for (const bad of ["{","null",JSON.stringify({version:"a",steps:[{at:5,choice:"keep"}],cursor:1}),
    JSON.stringify({version:"a",steps:[{at:1,choice:{custom:" "}}],cursor:1})])
    assert.throws(()=>readJournal(bad,"a",2));
});

test("job context quotes verbatim lines, skips links and never fabricates requirements", () => {
  assert.equal(jobEvidence("We work in strong teams. Run usability tests with customers.","Use usability tests with customers."),"Run usability tests with customers.");
  assert.equal(jobEvidence("https://example.com/design","design example"),"");
  assert.equal(jobEvidence("We want strong teams.","Strong teams"),"");
  assert.equal(guidance("experience","Signups increased by 24%\nTested with 12 users","Tested with 12 users\nSignups increased by 24%")[0],"Check the order");
  assert.equal(guidance("experience","Tested with users","Tested with 10 users")[0],"Verify the numbers");
  assert.equal(guidance("experience","Tested with 7 users","Tested with users")[0],"Check the details");
});

test("fit guidance quotes requirements, skips employer labels and links", () => {
  const role = "Product Designer at Juniper Studio\nDesign onboarding flows for a finance app. Plan and run usability tests with customers.";
  assert.equal(jobRequirement(role, ["juniper","studio","flows"]), "Design onboarding flows for a finance app.");
  assert.equal(jobRequirement(role, ["juniper","studio","applicant"]), "");
  assert.equal(jobRequirement("https://example.test/job/accounting", ["accounting"]), "");
});
