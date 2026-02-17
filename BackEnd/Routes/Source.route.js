const express=require('express')
const upload = require('../Middlewares/upload.middleware')
const { SourceUpload } = require('../Controllers/Source.controller')

const Source_Route=express.Router()

Source_Route.post('/api/upload',upload.single('file'), SourceUpload)

module.exports=Source_Route