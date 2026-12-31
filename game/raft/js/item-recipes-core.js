/* Shared server/client recipe catalogue. Item IDs remain the legacy stable IDs. */
(function (root) {
  'use strict';
  const ItemSystem = typeof module === 'object' && module.exports ? require('./item-system-core.js') : root.RAFT_ITEM_SYSTEM;
  const Torch = typeof module === 'object' && module.exports ? require('./torch-core.js') : root.RAFT_TORCH;
  const recipe = (id, out, cost, options = {}) => Object.freeze({ id, out, cost: Object.freeze({ ...cost }), quantity: options.quantity || 1,
    equipment: !!options.equipment, station: options.station || 'hand', requires: Object.freeze((options.requires || []).slice()), requiresGear: Object.freeze((options.requiresGear || []).slice()) });
  const RECIPES = Object.freeze([
    recipe('tali','tali',{ daun:3 }), recipe('paku','paku',{ besi:1 },{ quantity:3, requires:['besi'] }),
    recipe('botol','botol',{ plastik:6,vinegoo:1 },{ station:'workbench',requires:['vinegoo'] }),
    recipe('cangkir','cangkir',{ plastik:4 },{ station:'workbench' }),
    recipe('batabasah','batabasah',{ tanahliat:2,pasir:1 },{ station:'workbench',requires:['tanahliat','pasir'] }),
    recipe('baut','baut',{ ingotbesi:1 },{ station:'workbench',requires:['ingotbesi'] }),
    recipe('engsel','engsel',{ ingotbesi:1 },{ station:'workbench',requires:['ingotbesi'] }),
    recipe('papanSirkuit','papanSirkuit',{ plastik:2,ingottembaga:1,vinegoo:1 },{ station:'workbench',requires:['ingottembaga','vinegoo'] }),
    recipe('baterai','baterai',{ ingottembaga:1,plastik:2,besi:1 },{ station:'workbench',requires:['ingottembaga'] }),
    recipe('jangkar','jangkar',{ besi:3,tali:2,kayu:2 },{ station:'workbench',equipment:true }),
    recipe('sarung','sarung',{ daun:4,tali:2 },{ station:'workbench',equipment:true }),
    recipe('sepatu','sepatu',{ plastik:4,tali:1 },{ station:'workbench',equipment:true }),
    recipe('kacamata','kacamata',{ plastik:3,besi:1 },{ station:'workbench',equipment:true }),
    recipe('topi','topi',{ daun:6,tali:1 },{ station:'workbench',equipment:true }),
    recipe('kompos','kompos',{ rumputlaut:2,daging:1,daun:2 },{ quantity:2 }),
    recipe('perbanherbal','perbanherbal',{ lidahbuaya:2,seratrami:1 }),
    recipe('talikuat','talikuat',{ seratrami:3,vinegoo:1 }),
    recipe('zirahkuat','zirahkuat',{ talikuat:2,lidahbuaya:2,ingotbesi:2 },{ station:'workbench',equipment:true,requiresGear:['zirah'] }),
    recipe('obor','obor',Torch.recipe.cost),
    recipe('kerangbakar','kerangbakar',{ kerang:1,kayu:1 }),
    recipe('pepesikan','pepesikan',{ ikan:2,daun:2,kayu:1 }),
    recipe('supkentang','supkentang',{ kentang:2,bit:1,air:1,kayu:1 }),
    recipe('nasikelapa','nasikelapa',{ kelapa:2,ikanmatang:1 }),
    recipe('saladbuah','saladbuah',{ nanas:1,mangga:2 }),
    recipe('ikanasap','ikanasap',{ ikan:2,kayu:1 },{ quantity:2 }),
    recipe('bahanbakar','bahanbakar',{ rumputlaut:2,kelapa:1 },{ quantity:2,station:'workbench' }),
    recipe('kapakbesi','kapakbesi',{ kayu:2,ingotbesi:3,tali:2 },{ station:'workbench',equipment:true }),
    recipe('beliung','beliung',{ kayu:3,ingotbesi:2,tali:2 },{ station:'workbench',equipment:true }),
    recipe('beliungbesi','beliungbesi',{ kayu:2,ingotbesi:4,tali:2 },{ station:'workbench',equipment:true,requiresGear:['beliung'] }),
    recipe('panah','panah',{ kayu:2,besi:1,bulu:1 },{ quantity:5,station:'workbench' }),
    recipe('panahbesi','panahbesi',{ kayu:2,ingotbesi:1,bulu:2 },{ quantity:4,station:'workbench' }),
    recipe('parang','parang',{ kayu:3,besi:2,tali:1 },{ station:'workbench',equipment:true }),
    recipe('tombak','tombak',{ kayu:4,besi:2,tali:2 },{ station:'workbench',equipment:true }),
    recipe('kapak','kapak',{ kayu:3,ingotbesi:2,tali:2 },{ station:'workbench',equipment:true }),
    recipe('belati','belati',{ kayu:2,besi:2,tali:1 },{ station:'workbench',equipment:true }),
    recipe('pedang','pedang',{ kayu:5,besi:2,tali:2 },{ station:'workbench',equipment:true }),
    recipe('pedangbesi','pedangbesi',{ kayu:3,ingotbesi:4,tali:2 },{ station:'workbench',equipment:true }),
    recipe('tombakbesi','tombakbesi',{ kayu:3,ingotbesi:3,tali:2 },{ station:'workbench',equipment:true }),
    recipe('busur','busur',{ kayu:3,tali:4,daun:2 },{ station:'workbench',equipment:true }),
    recipe('zirah','zirah',{ plastik:10,besi:6,tali:4 },{ station:'workbench',equipment:true })
  ]);
  if (!ItemSystem.registerRecipes(RECIPES)) throw new Error('Katalog resep Bagian 2 tidak valid.');
  const api = Object.freeze({ RECIPES, find(id) { return RECIPES.find(row => row.id === id) || null; } });
  root.RAFT_ITEM_RECIPES = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
