/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_1037645436")

  // update collection data
  unmarshal({
    "createRule": "@request.auth.id != \"\" && @request.auth.companyID = companyID\n",
    "deleteRule": "@request.auth.id != \"\" && @request.auth.companyID = companyID\n",
    "listRule": "@request.auth.id != \"\" && @request.auth.companyID = companyID\n",
    "updateRule": "@request.auth.id != \"\" && @request.auth.companyID = companyID\n",
    "viewRule": "@request.auth.id != \"\" && @request.auth.companyID = companyID\n"
  }, collection)

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_1037645436")

  // update collection data
  unmarshal({
    "createRule": null,
    "deleteRule": null,
    "listRule": null,
    "updateRule": null,
    "viewRule": null
  }, collection)

  return app.save(collection)
})
