/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3866053794")

  // add field
  collection.fields.addAt(45, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text601212682",
    "max": 0,
    "min": 0,
    "name": "videoPage1",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(46, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text3135018672",
    "max": 0,
    "min": 0,
    "name": "videoPage2",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(47, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text3453724198",
    "max": 0,
    "min": 0,
    "name": "videoPage3",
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
  collection.fields.removeById("text601212682")

  // remove field
  collection.fields.removeById("text3135018672")

  // remove field
  collection.fields.removeById("text3453724198")

  return app.save(collection)
})
