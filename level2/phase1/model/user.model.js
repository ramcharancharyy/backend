import { Mongoose } from "mongoose";

const userSchema=new Mongoose.Schema({

    name:String,
    email:String,
    password:String,
},{timestamps:true})

const User=mongoose.model("User",userSchema)
export default User