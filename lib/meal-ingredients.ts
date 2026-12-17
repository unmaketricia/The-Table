export type MealIngredient={meat?:string;cut?:string;available?:boolean;inventoryId?:string;inventoryQuantity?:number};
type IngredientMeal=MealIngredient&{ingredients?:MealIngredient[]};
// Older records keep their original fields until edited. Arrays take precedence
// over the first-row compatibility fields, so inventory is never counted twice.
export function mealIngredients(meal:IngredientMeal):MealIngredient[]{
 return Array.isArray(meal.ingredients)?meal.ingredients:[{meat:meal.meat,cut:meal.cut,available:meal.available,inventoryId:meal.inventoryId,inventoryQuantity:meal.inventoryQuantity}];
}
export function withMealIngredients<T extends IngredientMeal>(meal:T,ingredients:MealIngredient[]):T{
 const first=ingredients[0]||{};
 return {...meal,ingredients,meat:first.meat||'',cut:first.cut||'',available:!!first.available,inventoryId:first.inventoryId,inventoryQuantity:first.inventoryQuantity};
}
export function reservedForMeal(meal:IngredientMeal|undefined,inventoryId:string){
 return meal?mealIngredients(meal).reduce((sum,row)=>sum+(row.inventoryId===inventoryId?Number(row.inventoryQuantity||0):0),0):0;
}
export function templateIngredients(meal:IngredientMeal):MealIngredient[]{
 return mealIngredients(meal).map(row=>({meat:row.meat||'',cut:row.cut||'',available:false}));
}
export function availableForIngredient(meal:IngredientMeal,savedMeal:IngredientMeal|undefined,item:{id:string;stock?:number},index:number){
 const others=mealIngredients(meal).reduce((sum,row,i)=>sum+(i!==index&&row.inventoryId===item.id?Number(row.inventoryQuantity||0):0),0);
 return Math.max(0,Number(item.stock||0)+reservedForMeal(savedMeal,item.id)-others);
}
