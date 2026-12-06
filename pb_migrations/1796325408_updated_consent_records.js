/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_1497466344")

  // update collection data
  unmarshal({
    "createRule": "@request.auth.id != \"\" && @request.auth.companyID = companyID\n",
    "deleteRule": "@request.auth.id != \"\" && @request.auth.companyID = companyID\n",
    "listRule": "@request.auth.id != \"\" && @request.auth.companyID = companyID\n",
    "updateRule": "@request.auth.id != \"\" && @request.auth.companyID = companyID\n",
    "viewRule": "@request.auth.id != \"\" && @request.auth.companyID = companyID\n"
  }, collection)

  // update field
  collection.fields.addAt(1, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text2969879425",
    "max": 0,
    "min": 0,
    "name": "companyID",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_1497466344")

  // update collection data
  unmarshal({
    "createRule": null,
    "deleteRule": null,
    "listRule": null,
    "updateRule": null,
    "viewRule": null
  }, collection)

  // update field
  collection.fields.addAt(1, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text2969879425",
    "max": 0,
    "min": 0,
    "name": "companyid",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  return app.save(collection)
})
