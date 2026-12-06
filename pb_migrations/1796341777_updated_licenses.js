/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_1065113382")

  // update collection data
  unmarshal({
    "createRule": "@request.auth.id != \"\" && companyId = @request.auth.companyId",
    "deleteRule": "@request.auth.id != \"\" && companyId = @request.auth.companyId",
    "listRule": "@request.auth.id != \"\" && companyId = @request.auth.companyId",
    "updateRule": "@request.auth.id != \"\" && companyId = @request.auth.companyId",
    "viewRule": "@request.auth.id != \"\" && companyId = @request.auth.companyId"
  }, collection)

  // update field
  collection.fields.addAt(1, new Field({
    "autogeneratePattern": "",
    "help": "",
    "hidden": false,
    "id": "text2969879425",
    "max": 0,
    "min": 0,
    "name": "companyId",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_1065113382")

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
})
