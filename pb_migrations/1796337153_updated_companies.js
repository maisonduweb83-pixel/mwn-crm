/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3866053794")

  // add field
  collection.fields.addAt(48, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text4007688497",
    "max": 0,
    "min": 0,
    "name": "simulationMediaSide",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3866053794")

  // remove field
  collection.fields.removeById("text4007688497")

  return app.save(collection)
})
