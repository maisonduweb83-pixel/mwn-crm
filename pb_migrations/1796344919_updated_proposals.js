/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3247561751")

  // add field
  collection.fields.addAt(4, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text2043268272",
    "max": 0,
    "min": 0,
    "name": "simulationId",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(5, new Field({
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
  collection.fields.addAt(6, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text2929936659",
    "max": 0,
    "min": 0,
    "name": "reference",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(7, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text2063623452",
    "max": 0,
    "min": 0,
    "name": "status",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(8, new Field({
    "help": "",
    "hidden": false,
    "id": "number3863618052",
    "max": null,
    "min": null,
    "name": "totalHT",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(9, new Field({
    "help": "",
    "hidden": false,
    "id": "number4082640934",
    "max": null,
    "min": null,
    "name": "totalTVA",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(10, new Field({
    "help": "",
    "hidden": false,
    "id": "number794831752",
    "max": null,
    "min": null,
    "name": "totalTTC",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(11, new Field({
    "help": "",
    "hidden": false,
    "id": "number2228721826",
    "max": null,
    "min": null,
    "name": "aidesIndicatives",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(12, new Field({
    "help": "",
    "hidden": false,
    "id": "number914964331",
    "max": null,
    "min": null,
    "name": "aidesConfirmees",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(13, new Field({
    "help": "",
    "hidden": false,
    "id": "number1610452584",
    "max": null,
    "min": null,
    "name": "resteAChargeIndicatif",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(14, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text3506635866",
    "max": 0,
    "min": 0,
    "name": "validUntil",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(15, new Field({
    "help": "",
    "hidden": false,
    "id": "number1538108716",
    "max": null,
    "min": null,
    "name": "sentAt",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(16, new Field({
    "help": "",
    "hidden": false,
    "id": "number2534152526",
    "max": null,
    "min": null,
    "name": "signedAt",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(17, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text1766178377",
    "max": 0,
    "min": 0,
    "name": "documentUrl",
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
  collection.fields.addAt(19, new Field({
    "help": "",
    "hidden": false,
    "id": "json142008537",
    "maxSize": 0,
    "name": "photos",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(20, new Field({
    "help": "",
    "hidden": false,
    "id": "json2523884538",
    "maxSize": 0,
    "name": "photoPaths",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(21, new Field({
    "help": "",
    "hidden": false,
    "id": "json699032626",
    "maxSize": 0,
    "name": "videos",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(22, new Field({
    "help": "",
    "hidden": false,
    "id": "json281642194",
    "maxSize": 0,
    "name": "videoPaths",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "json"
  }))

  // add field
  collection.fields.addAt(23, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text730447684",
    "max": 0,
    "min": 0,
    "name": "clientNom",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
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
  const collection = app.findCollectionByNameOrId("pbc_3247561751")

  // remove field
  collection.fields.removeById("text2043268272")

  // remove field
  collection.fields.removeById("text1411531404")

  // remove field
  collection.fields.removeById("text2929936659")

  // remove field
  collection.fields.removeById("text2063623452")

  // remove field
  collection.fields.removeById("number3863618052")

  // remove field
  collection.fields.removeById("number4082640934")

  // remove field
  collection.fields.removeById("number794831752")

  // remove field
  collection.fields.removeById("number2228721826")

  // remove field
  collection.fields.removeById("number914964331")

  // remove field
  collection.fields.removeById("number1610452584")

  // remove field
  collection.fields.removeById("text3506635866")

  // remove field
  collection.fields.removeById("number1538108716")

  // remove field
  collection.fields.removeById("number2534152526")

  // remove field
  collection.fields.removeById("text1766178377")

  // remove field
  collection.fields.removeById("text3764321573")

  // remove field
  collection.fields.removeById("json142008537")

  // remove field
  collection.fields.removeById("json2523884538")

  // remove field
  collection.fields.removeById("json699032626")

  // remove field
  collection.fields.removeById("json281642194")

  // remove field
  collection.fields.removeById("text730447684")

  // remove field
  collection.fields.removeById("number2261412156")

  // remove field
  collection.fields.removeById("number3175243278")

  return app.save(collection)
})
