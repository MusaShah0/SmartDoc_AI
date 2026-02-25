const express=require('express')
const upload = require('../Middlewares/upload.middleware')
const { SourceUpload,Chat } = require('../Controllers/Source.controller')

const Source_Route=express.Router()

Source_Route.post('/api/upload',upload.single('file'), SourceUpload)
Source_Route.get('/api/chat',Chat)

module.exports=Source_Route