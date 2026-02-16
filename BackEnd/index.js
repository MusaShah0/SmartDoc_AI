const express= require('express')
const mongoose=require("mongoose")

const app=express()

require('dotenv').config()

app.listen(process.env.PORT,()=>
{
    console.log("Server Running")
    mongoose.connect(process.env.DB_URL).then(()=>
    {
        console.log("DB Connected")
    })
})
