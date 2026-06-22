const ResumeModel = require('../Models/resume');
const multer = require("multer");

const path = require("path");
const { CohereClient } = require("cohere-ai");

const fs = require('fs');
const cohere = new CohereClient({
    token: "rZ7Vf8ct9dygV0R3qwyv2MIRp6UfT8fP7U34M8DF",
});


exports.addResume = async (req, res) => {
    try {
        const { job_desc, user } = req.body;
        // console.log(req.file)
        // console.log(job_desc,user)
        const pdfParse = require('pdf-parse')
        const pdfpath = req.file.path;
        const dataBuffer = fs.readFileSync(pdfpath);
        const pdfData = await pdfParse(dataBuffer);

        const prompt = `
       
       

        You are a resume screening assistant.
        Compare the following resume text with the provided Job Desccription (JD) and give a match score (0-100) and feedback.

        Resume:
        ${pdfData.text}

        Job Description:
        ${job_desc}

        Return the score and a Brief explation in this format:
        Score: XX
        Reason:...
        
        `
            ;

        const response = await cohere.chat({
            model: "command-a-03-2025",
            message: prompt,
            max_tokens: 100,
            temperature: 0.7,
        });
        let result = response.text;

        const match = result.match(/Score:\s*(\d+)/);
        const score = match ? parseInt(match[1], 10) : null;
        const reasonMatch = result.match(/Reason:\s*([\s\S]*)/);
        const reason = reasonMatch ? reasonMatch[1].trim() : null


        const newResume = new ResumeModel({
            user,
            resume_name: req.file.originalname,
            job_desc,
            score,
            feedback: reason
        });

        await newResume.save();

        fs.unlinkSync(pdfpath);//remove temp file

        res.status(200).json({ message: "Your analysis are ready", data: newResume })

    } catch (err) {
        console.log(err);
        res.status(500).json({ error: 'Server error', message: err.mesaage });
    }
}

exports.getAllResumesForUser = async (req, res) => {
    try {
        const { user } = req.params;
        let resumes = await ResumeModel.find({ user: user }).sort({ createAt: -1 });
        return res.status(200).json({ message: "Your Previous History", resumes: resumes})

    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Server error', message: err.mesaage });
    }
}

exports.getResumeForAdmin = async (req, res) => {
    try {
        let resumes = await ResumeModel.find({}).sort({ createAt: -1 }).populate('user');
        return res.status(200).json({ message: "Fetched all History", resumes: resumes })
    } catch (err) {
        console.log(err);
        return res.status(500).json({ error: 'Server error', message: err.mesaage });
    }
}

