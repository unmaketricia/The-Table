'use client';
import {useId} from 'react';
import {Plus,Trash2} from 'lucide-react';
import {mealIngredients,availableForIngredient,type MealIngredient} from '@/lib/meal-ingredients';
type Stock={id:string;meat?:string;cut?:string;stock?:number};
type Meal=MealIngredient&{ingredients?:MealIngredient[]};
const defaults=['Chicken','Beef','Pork','Fish','Seafood','Eggs','Tofu','Beans','Lentils','Vegetables'];
export function MealIngredientsEditor({meal,savedMeal,inventory,disabled,onChange}:{meal:Meal;savedMeal?:Meal;inventory:Stock[];disabled:boolean;onChange:(rows:MealIngredient[])=>void}){
 const uid=useId(),rows=mealIngredients(meal),suggestions=[...new Set([...defaults,...inventory.map(item=>item.meat||'')].filter(Boolean))];
 function change(index:number,patch:Partial<MealIngredient>){onChange(rows.map((row,i)=>i===index?{...row,...patch}:row))}
 const available=(item:Stock,index:number)=>availableForIngredient(meal,savedMeal,item,index);
 return <div className="meal-ingredients-editor">
  {rows.map((row,index)=>{const selected=inventory.find(item=>item.id===row.inventoryId),options=inventory.filter(item=>item.meat?.trim().toLocaleLowerCase()===row.meat?.trim().toLocaleLowerCase()&&(available(item,index)>0||item.id===row.inventoryId));const fieldId=uid+'-'+index;return <fieldset className="meal-ingredient-row" key={index} disabled={disabled}>
   <legend className="sr-only">Ingredient {index+1}</legend>
   <div className="ingredient-fields">
    <div><div className="ingredient-label-row"><label htmlFor={fieldId}>Main Ingredient{index>0?' '+(index+1):''}</label>{index===0?<button type="button" className="add-main-ingredient" aria-label="Add main ingredient" title="Add another main ingredient" disabled={disabled||rows.length>=12} onClick={()=>onChange([...rows,{meat:'',cut:'',available:false}])}><Plus size={18} aria-hidden="true"/></button>:<button type="button" className="remove-main-ingredient" aria-label={'Remove ingredient '+(index+1)} title="Remove this ingredient" onClick={()=>onChange(rows.filter((_,i)=>i!==index))}><Trash2 size={17} aria-hidden="true"/></button>}</div><input id={fieldId} list={uid+'-suggestions'} value={row.meat||''} maxLength={80} required={rows.length>1} onChange={e=>change(index,{meat:e.target.value,cut:'',inventoryId:undefined,inventoryQuantity:undefined,available:false})}/></div>
    <label className="ingredient-variant" htmlFor={fieldId+'-variant'}><span className="ingredient-label-row">Variant/Cut</span><select id={fieldId+'-variant'} value={row.inventoryId||(row.cut?'saved-cut':'')} disabled={!row.meat} onChange={e=>{const item=inventory.find(item=>item.id===e.target.value);change(index,item?{inventoryId:item.id,inventoryQuantity:1,meat:item.meat,cut:item.cut,available:true}:{inventoryId:undefined,inventoryQuantity:undefined,cut:'',available:false})}}><option value="">{row.meat?'Select variant/cut':'Choose a main ingredient first'}</option>{!row.inventoryId&&row.cut&&<option value="saved-cut" disabled>{row.cut} (saved)</option>}{options.map(item=><option key={item.id} value={item.id}>{item.cut} — {available(item,index)} available</option>)}</select></label>
   </div>
   {row.inventoryId?<div className="ingredient-quantity"><label htmlFor={fieldId+'-quantity'}>Quantity to use<input id={fieldId+'-quantity'} required type="number" inputMode="numeric" min="1" max={selected?available(selected,index):0} step="1" value={row.inventoryQuantity??''} onChange={e=>change(index,{inventoryQuantity:e.target.value===''?undefined:Number(e.target.value)})}/></label>{!selected&&<p role="alert">This inventory item is no longer available. Choose another variant.</p>}</div>:<label className="ingredient-available"><input type="checkbox" checked={!!row.available} onChange={e=>change(index,{available:e.target.checked})}/> Main ingredient available</label>}
  </fieldset>})}
  <datalist id={uid+'-suggestions'}>{suggestions.map(name=><option key={name} value={name}/>)}</datalist>
  <p className="ingredient-inventory-note">1 = one cooking portion. Inventory is shared across all menus. Changes apply when you save.</p>
 </div>;
}
