/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3866053794")

  // add field
  collection.fields.addAt(53, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text212635077",
    "max": 0,
    "min": 0,
    "name": "subscriptionStatus",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(54, new Field({
    "help": "",
    "hidden": false,
    "id": "number339351633",
    "max": null,
    "min": null,
    "name": "subscriptionSeats",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(55, new Field({
    "help": "",
    "hidden": false,
    "id": "number4230740132",
    "max": null,
    "min": null,
    "name": "pricePerSeatEur",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(56, new Field({
    "help": "",
    "hidden": false,
    "id": "number3399260092",
    "max": null,
    "min": null,
    "name": "monthlyTotal",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(57, new Field({
    "help": "",
    "hidden": false,
    "id": "number882973326",
    "max": null,
    "min": null,
    "name": "subscriptionStart",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(58, new Field({
    "help": "",
    "hidden": false,
    "id": "number1081796425",
    "max": null,
    "min": null,
    "name": "nextBillingAt",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(59, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text3260051789",
    "max": 0,
    "min": 0,
    "name": "paddleCustomerId",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(60, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text2844115671",
    "max": 0,
    "min": 0,
    "name": "paddleSubscriptionId",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(61, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text914986505",
    "max": 0,
    "min": 0,
    "name": "paddleTransactionId",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // add field
  collection.fields.addAt(62, new Field({
    "help": "",
    "hidden": false,
    "id": "number162525233",
    "max": null,
    "min": null,
    "name": "billingUpdatedAt",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3866053794")

  // remove field
  collection.fields.removeById("text212635077")

  // remove field
  collection.fields.removeById("number339351633")

  // remove field
  collection.fields.removeById("number4230740132")

  // remove field
  collection.fields.removeById("number3399260092")

  // remove field
  collection.fields.removeById("number882973326")

  // remove field
  collection.fields.removeById("number1081796425")

  // remove field
  collection.fields.removeById("text3260051789")

  // remove field
  collection.fields.removeById("text2844115671")

  // remove field
  collection.fields.removeById("text914986505")

  // remove field
  collection.fields.removeById("number162525233")

  return app.save(collection)
})
