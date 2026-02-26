const express= require('express')
const mongoose=require("mongoose")
const cors=require('cors')
const Source_Route = require('./Routes/Source.route')

const app=express()

require('dotenv').config()

app.use(express.json())
app.use(cors({ origin: '*' }))
app.use('',Source_Route)

app.listen(process.env.PORT,()=>
{
    console.log("Server Running")
    mongoose.connect(process.env.DB_URL).then(()=>
    {
        console.log("DB Connected")
    })
})
