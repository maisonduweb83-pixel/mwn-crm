/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_896169707")

  // add field
  collection.fields.addAt(9, new Field({
    "help": "",
    "hidden": false,
    "id": "json3343123541",
    "maxSize": 0,
    "name": "client",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(10, new Field({
    "help": "",
    "hidden": false,
    "id": "json4043129943",
    "maxSize": 0,
    "name": "logement",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(11, new Field({
    "help": "",
    "hidden": false,
    "id": "json177272702",
    "maxSize": 0,
    "name": "solutions",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(12, new Field({
    "help": "",
    "hidden": false,
    "id": "json1441634050",
    "maxSize": 0,
    "name": "resultats",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(13, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text3848597695",
    "max": 0,
    "min": 0,
    "name": "statut",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(14, new Field({
    "help": "",
    "hidden": false,
    "id": "number677344733",
    "max": null,
    "min": null,
    "name": "etape",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(15, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text3764321573",
    "max": 0,
    "min": 0,
    "name": "ownerId",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(16, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text599705203",
    "max": 0,
    "min": 0,
    "name": "societeId",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(17, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text1535054327",
    "max": 0,
    "min": 0,
    "name": "assignedTo",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(18, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text3545646658",
    "max": 0,
    "min": 0,
    "name": "createdBy",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(19, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text1411531404",
    "max": 0,
    "min": 0,
    "name": "prospectId",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(20, new Field({
    "help": "",
    "hidden": false,
    "id": "json3493198471",
    "maxSize": 0,
    "name": "options",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(21, new Field({
    "help": "",
    "hidden": false,
    "id": "json3348124398",
    "maxSize": 0,
    "name": "consentements",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(22, new Field({
    "help": "",
    "hidden": false,
    "id": "json315797377",
    "maxSize": 0,
    "name": "medias",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(23, new Field({
    "help": "",
    "hidden": false,
    "id": "json1326724116",
    "maxSize": 0,
    "name": "metadata",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(24, new Field({
    "help": "",
    "hidden": false,
    "id": "number2261412156",
    "max": null,
    "min": null,
    "name": "createdAt",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(25, new Field({
    "help": "",
    "hidden": false,
    "id": "number3175243278",
    "max": null,
    "min": null,
    "name": "updatedAt",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_896169707")

  // remove field
  collection.fields.removeById("json3343123541")

  // remove field
  collection.fields.removeById("json4043129943")

  // remove field
  collection.fields.removeById("json177272702")

  // remove field
  collection.fields.removeById("json1441634050")

  // remove field
  collection.fields.removeById("text3848597695")

  // remove field
  collection.fields.removeById("number677344733")

  // remove field
  collection.fields.removeById("text3764321573")

  // remove field
  collection.fields.removeById("text599705203")

  // remove field
  collection.fields.removeById("text1535054327")

  // remove field
  collection.fields.removeById("text3545646658")

  // remove field
  collection.fields.removeById("text1411531404")

  // remove field
  collection.fields.removeById("json3493198471")

  // remove field
  collection.fields.removeById("json3348124398")

  // remove field
  collection.fields.removeById("json315797377")

  // remove field
  collection.fields.removeById("json1326724116")

  // remove field
  collection.fields.removeById("number2261412156")

  // remove field
  collection.fields.removeById("number3175243278")

  return app.save(collection)
})
