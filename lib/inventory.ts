import {mealIngredients,withMealIngredients,type MealIngredient} from './meal-ingredients.ts';
export type Entry={id:string;kind:string;[key:string]:unknown};
export class InventoryError extends Error{}
const rounded=(n:number)=>Math.round(n*1000)/1000;
function quantity(value:unknown,positive=false){
 if(typeof value!=='number'||!Number.isInteger(value)||value<0||value>1000000||(positive&&value===0))throw new InventoryError('Enter a whole-number quantity. Each quantity is one cooking portion.');
 return value;
}
function allocations(e:Entry|undefined){
 if(!e||e.kind!=='meal'||e.favoriteTemplate)return [];
 if(e.ingredients!==undefined&&(!Array.isArray(e.ingredients)||e.ingredients.length<1||e.ingredients.length>12))throw new InventoryError('Keep between one and twelve main ingredients in a meal.');
 const rows=mealIngredients(e as {ingredients?:MealIngredient[]});
 return rows.flatMap(row=>{
  if(!row||typeof row!=='object')throw new InventoryError('Choose a valid main ingredient.');
  if(row.meat!==undefined&&(typeof row.meat!=='string'||row.meat.length>80))throw new InventoryError('Enter a main ingredient of up to 80 characters.');
  if(row.cut!==undefined&&(typeof row.cut!=='string'||row.cut.length>150))throw new InventoryError('Enter a variant / cut of up to 150 characters.');
  if(!row.inventoryId)return [];
  if(typeof row.inventoryId!=='string'||typeof e.date!=='string'||!e.date)throw new InventoryError('Choose a date for this inventory meal.');
  return [{id:row.inventoryId,amount:quantity(row.inventoryQuantity,true)}];
 });
}
// Compare persisted allocations to the requested state, so retries and date swaps
// do not deduct stock twice. The caller holds the database transaction lock.
export function planInventoryChange(current:Entry[],items:Entry[],action:'save'|'delete'){
 const original=new Map(current.map(e=>[e.id,e]));
 const next=new Map(current.map(e=>[e.id,{...e}]));
 const ids=new Set<string>();
 const deltas=new Map<string,number>();
 for(const input of items){
  if(ids.has(input.id))throw new InventoryError('An entry was submitted twice.');
  ids.add(input.id);
  const old=original.get(input.id);
  if(old&&old.kind!==input.kind)throw new InventoryError('This entry has changed. Refresh and try again.');
  if(action==='delete'){next.delete(input.id);continue;}
  const item={...input};
  if(item.kind==='inventory'){
   if(typeof item.cut!=='string'||!item.cut.trim()||typeof item.meat!=='string'||!item.meat.trim())throw new InventoryError('Choose a protein and enter a variant / cut.');
   delete item.unit;
   quantity(item.stock);
   if(old&&(item.stockVersion??0)!==(old.stockVersion??0))throw new InventoryError('This stock has changed. Close the editor and reopen it to see the latest quantity.');
   item.cut=item.cut.trim();item.stockVersion=Number(old?.stockVersion??0)+1;
  }
  if(item.kind==='meal'&&item.favoriteTemplate){delete item.inventoryId;delete item.inventoryQuantity;if(item.ingredients!==undefined){if(!Array.isArray(item.ingredients)||item.ingredients.length<1||item.ingredients.length>12)throw new InventoryError('Keep between one and twelve main ingredients in a meal.');item.ingredients=item.ingredients.map(row=>{if(!row||typeof row!=='object')throw new InventoryError('Choose a valid main ingredient.');const clean={...row};delete clean.inventoryId;delete clean.inventoryQuantity;clean.available=false;return clean})}}
  next.set(item.id,item);
 }
 for(const id of ids){
  const before=allocations(original.get(id)),after=allocations(next.get(id));
  for(const used of before)deltas.set(used.id,(deltas.get(used.id)??0)+used.amount);
  for(const used of after)deltas.set(used.id,(deltas.get(used.id)??0)-used.amount);
 }
 for(const [id,delta] of deltas){
  if(Math.abs(delta)<0.0000001)continue;
  const stock=next.get(id);
  if(!stock||stock.kind!=='inventory')throw new InventoryError('The selected inventory item is no longer available.');
  const remaining=rounded(quantity(stock.stock)+delta);
  if(remaining<0)throw new InventoryError(`Not enough ${stock.cut} in inventory. Reduce the quantity or choose another item.`);
  stock.stock=quantity(remaining);stock.stockVersion=Number(stock.stockVersion??0)+1;
 }
 for(const e of next.values()){
  const used=allocations(e);
  for(const allocation of used){
   const stock=next.get(allocation.id);
   if(!stock||stock.kind!=='inventory')throw new InventoryError('This inventory item is used by a meal. Remove it from the meal before deleting it.');
  }
  if(e.kind==='meal'&&ids.has(e.id)&&action==='save'){
   if(Array.isArray(e.ingredients)){
    const rows=mealIngredients({ingredients:e.ingredients as MealIngredient[]}).map(row=>{const stock=row.inventoryId?next.get(row.inventoryId):undefined;return stock?{...row,meat:String(stock.meat),cut:String(stock.cut),available:true}:{...row}});
    Object.assign(e,withMealIngredients({ingredients:e.ingredients as MealIngredient[]},rows));
   }else if(used.length){const stock=next.get(used[0].id)!;e.meat=stock.meat;e.cut=stock.cut;e.available=true;}
  }
 }
 const changed=[...next.values()].filter(e=>JSON.stringify(e)!==JSON.stringify(original.get(e.id)));
 return {entries:[...next.values()],changed,deleted:current.filter(e=>!next.has(e.id))};
}
