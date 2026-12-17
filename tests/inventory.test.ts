import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planInventoryChange,type Entry} from '../lib/inventory.ts';
const stock:Entry={id:'chicken',kind:'inventory',meat:'Chicken',cut:'Thigh',stock:3,stockVersion:1};
const meal:Entry={id:'monday',kind:'meal',date:'2026-11-16',inventoryId:'chicken',inventoryQuantity:1};
const amount=(entries:Entry[])=>entries.find(e=>e.id==='chicken')?.stock;
test('save deducts stock and a repeated save is idempotent',()=>{
 const saved=planInventoryChange([stock],[meal],'save');assert.equal(amount(saved.entries),2);
 assert.equal(amount(planInventoryChange(saved.entries,[meal],'save').entries),2);
});
test('editing amount applies only the difference; deleting restores stock',()=>{
 const saved=planInventoryChange([stock],[meal],'save').entries;
 const edited=planInventoryChange(saved,[{...meal,inventoryQuantity:2}],'save').entries;
 assert.equal(amount(edited),1);assert.equal(amount(planInventoryChange(edited,[meal],'delete').entries),3);
});
test('switching cuts returns the old stock and deducts the new stock',()=>{
 const other={...stock,id:'pork',meat:'Pork',cut:'Belly',stock:2};
 const saved=planInventoryChange([stock,other],[meal],'save').entries;
 const next=planInventoryChange(saved,[{...meal,inventoryId:'pork',inventoryQuantity:1}],'save').entries;
 assert.equal(amount(next),3);assert.equal(next.find(e=>e.id==='pork')?.stock,1);
});
test('overbooking is rejected against the latest saved stock',()=>{
 const saved=planInventoryChange([stock],[{...meal,inventoryQuantity:3}],'save').entries;
 assert.throws(()=>planInventoryChange(saved,[{...meal,id:'tuesday'}],'save'),/Not enough/);
});
test('date changes and favorites do not consume additional stock',()=>{
 const saved=planInventoryChange([stock],[meal],'save').entries;
 assert.equal(amount(planInventoryChange(saved,[{...meal,date:'2026-11-17'}],'save').entries),2);
 assert.equal(amount(planInventoryChange(saved,[{...meal,id:'favorite',favoriteTemplate:true}],'save').entries),2);
});
test('cancelled inventory link restores stock and linked inventory cannot be deleted',()=>{
 const saved=planInventoryChange([stock],[meal],'save').entries;
 assert.throws(()=>planInventoryChange(saved,[stock],'delete'),/used by a meal/);
 assert.equal(amount(planInventoryChange(saved,[{...meal,inventoryId:'',inventoryQuantity:undefined}],'save').entries),3);
});
test('invalid quantities and stale stock edits are rejected',()=>{
 for(const value of [-1,NaN,0,0.5,0.0001])assert.throws(()=>planInventoryChange([stock],[{...meal,inventoryQuantity:value}],'save'));
 const saved=planInventoryChange([stock],[meal],'save').entries;
 assert.throws(()=>planInventoryChange(saved,[{...stock,stock:10}],'save'),/stock has changed/);
});

test('multiple inventory ingredients are reserved together and repeated saves do not double deduct',()=>{
 const second={...stock,id:'fish',meat:'Fish',cut:'Fillet',stock:4};
 const multiple={...meal,ingredients:[{inventoryId:'chicken',inventoryQuantity:2},{inventoryId:'fish',inventoryQuantity:3}]};
 const before=[stock,second];const saved=planInventoryChange(before,[multiple],'save').entries;
 assert.equal(amount(saved),1);assert.equal(saved.find(e=>e.id==='fish')?.stock,1);
 assert.equal(amount(before),3);assert.equal(before[1].stock,4);
 const again=planInventoryChange(saved,[multiple],'save').entries;assert.equal(amount(again),1);assert.equal(again.find(e=>e.id==='fish')?.stock,1);
 assert.deepEqual((again.find(e=>e.id===meal.id)!.ingredients as {meat:string;cut:string}[]).map(row=>[row.meat,row.cut]),[['Chicken','Thigh'],['Fish','Fillet']]);
});
test('editing, removing, and switching any ingredient returns only the affected reservations',()=>{
 const fish={...stock,id:'fish',meat:'Fish',cut:'Fillet',stock:5};const tofu={...stock,id:'tofu',meat:'Tofu',cut:'Firm',stock:3};
 const multiple={...meal,ingredients:[{inventoryId:'chicken',inventoryQuantity:1},{inventoryId:'fish',inventoryQuantity:2}]};
 const saved=planInventoryChange([stock,fish,tofu],[multiple],'save').entries;
 const changed=planInventoryChange(saved,[{...multiple,ingredients:[{inventoryId:'chicken',inventoryQuantity:2},{inventoryId:'tofu',inventoryQuantity:1}]}],'save').entries;
 assert.equal(amount(changed),1);assert.equal(changed.find(e=>e.id==='fish')?.stock,5);assert.equal(changed.find(e=>e.id==='tofu')?.stock,2);
 const removed=planInventoryChange(changed,[{...multiple,ingredients:[{inventoryId:'chicken',inventoryQuantity:2}]}],'save').entries;
 assert.equal(removed.find(e=>e.id==='tofu')?.stock,3);assert.equal(amount(removed),1);
 const deleted=planInventoryChange(removed,[multiple],'delete').entries;assert.equal(amount(deleted),3);
});
test('duplicate variant rows and different menus share a single stock budget',()=>{
 const multiple={...meal,ingredients:[{inventoryId:'chicken',inventoryQuantity:1},{inventoryId:'chicken',inventoryQuantity:2}]};
 const saved=planInventoryChange([stock],[multiple],'save').entries;assert.equal(amount(saved),0);
 assert.throws(()=>planInventoryChange([stock],[{...multiple,ingredients:[{inventoryId:'chicken',inventoryQuantity:2},{inventoryId:'chicken',inventoryQuantity:2}]}],'save'),/Not enough/);
 assert.throws(()=>planInventoryChange(saved,[{...meal,id:'custom-meal',profileId:'custom'}],'save'),/Not enough/);
 assert.throws(()=>planInventoryChange(saved,[saved.find(e=>e.id==='chicken')!],'delete'),/used by a meal/);
});
test('legacy meal conversion does not consume the original ingredient twice',()=>{
 const saved=planInventoryChange([stock],[meal],'save').entries;
 const converted=planInventoryChange(saved,[{...meal,ingredients:[{inventoryId:'chicken',inventoryQuantity:1},{meat:'Vegetables',cut:'Fresh',available:false}]}],'save').entries;
 assert.equal(amount(converted),2);assert.equal((converted.find(e=>e.id===meal.id)!.ingredients as unknown[]).length,2);
 const legacyAgain=planInventoryChange(converted,[meal],'save').entries;assert.equal(amount(legacyAgain),2);
});
test('multi ingredient favorites and date moves never consume extra stock',()=>{
 const multiple={...meal,ingredients:[{inventoryId:'chicken',inventoryQuantity:1},{inventoryId:'chicken',inventoryQuantity:1}]};
 const saved=planInventoryChange([stock],[multiple],'save').entries;
 const moved=planInventoryChange(saved,[{...multiple,date:'2026-11-17'}],'save').entries;assert.equal(amount(moved),1);
 const favorite=planInventoryChange(moved,[{...multiple,id:'favorite-multi',favoriteTemplate:true}],'save').entries;
 assert.equal(amount(favorite),1);assert.ok((favorite.find(e=>e.id==='favorite-multi')!.ingredients as {inventoryId?:string}[]).every(row=>!row.inventoryId));
});
test('invalid secondary ingredient quantities reject the entire meal without changing any stock',()=>{
 const fish={...stock,id:'fish',meat:'Fish',cut:'Fillet',stock:5};
 for(const bad of [0,-1,0.5,NaN,undefined]){
  const current=[stock,fish];assert.throws(()=>planInventoryChange(current,[{...meal,ingredients:[{inventoryId:'chicken',inventoryQuantity:1},{inventoryId:'fish',inventoryQuantity:bad}]}],'save'));
  assert.equal(amount(current),3);assert.equal(fish.stock,5);
 }
 for(const ingredients of [[],{},[null],Array.from({length:13},()=>({}))])assert.throws(()=>planInventoryChange([stock],[{...meal,ingredients}],'save'));
});
