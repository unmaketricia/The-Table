import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mealIngredients,withMealIngredients,availableForIngredient,templateIngredients} from '../lib/meal-ingredients.ts';
test('legacy display and row edits keep the first ingredient compatible',()=>{
 const meal={meat:'Chicken',cut:'Thigh',inventoryId:'stock',inventoryQuantity:2};
 assert.equal(mealIngredients(meal).length,1);
 const next=withMealIngredients(meal,[{meat:'Fish',cut:'Fillet'},{meat:'Tofu',cut:'Firm'}]);
 assert.equal(next.meat,'Fish');assert.equal(next.inventoryId,undefined);assert.equal(mealIngredients(next).length,2);assert.equal(meal.meat,'Chicken');
});
test('each row counts its saved reservation but subtracts the other draft rows',()=>{
 const item={id:'stock',stock:0};const saved={ingredients:[{inventoryId:'stock',inventoryQuantity:2},{inventoryId:'stock',inventoryQuantity:1}]};
 assert.equal(availableForIngredient(saved,saved,item,0),2);assert.equal(availableForIngredient(saved,saved,item,1),1);
 const changed={ingredients:[{inventoryId:'stock',inventoryQuantity:1},{inventoryId:'stock',inventoryQuantity:2}]};
 assert.equal(availableForIngredient(changed,saved,item,0),1);
 assert.equal(availableForIngredient({ingredients:[{inventoryId:'stock',inventoryQuantity:1}]},saved,item,0),3);
});
test('favorite reuse preserves every ingredient and cut without reserving stock',()=>{
 const rows=templateIngredients({ingredients:[{meat:'Chicken',cut:'Thigh',inventoryId:'a',inventoryQuantity:2},{meat:'Fish',cut:'Fillet',inventoryId:'b',inventoryQuantity:1}]});
 assert.deepEqual(rows,[{meat:'Chicken',cut:'Thigh',available:false},{meat:'Fish',cut:'Fillet',available:false}]);
});
