import { Queue, Worker } from "bullmq";
import Redis from "ioredis";
import sendEmail from "./lib/sendEmail.js";

const connection=new Redis("redis://localhost:6379",{
    maxRetriesPerRequest:null
})

const worker=new Worker("emailQueue",async(job)=>{
    const email=job.data.email
    console.log('job started');
    
    await sendEmail(email)
    console.log('job completed')
},{connection})


worker.on("failed", (job, err) => {
  console.error(`Job ${job?.id} failed:`, err.message);
});