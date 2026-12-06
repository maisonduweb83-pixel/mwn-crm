/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3866053794")

  // add field
  collection.fields.addAt(49, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text3590580781",
    "max": 0,
    "min": 0,
    "name": "simulationPartnersSide",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(50, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text37934578",
    "max": 0,
    "min": 0,
    "name": "simulationPartnersSize",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(51, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text1596509896",
    "max": 0,
    "min": 0,
    "name": "simulationVideoSide",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(52, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text2338976023",
    "max": 0,
    "min": 0,
    "name": "simulationVideoSize",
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
  collection.fields.removeById("text3590580781")

  // remove field
  collection.fields.removeById("text37934578")

  // remove field
  collection.fields.removeById("text1596509896")

  // remove field
  collection.fields.removeById("text2338976023")

  return app.save(collection)
})
