// index.js - Complete Code

const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');
const multer = require('multer');
const pdf = require('pdf-parse');

// Initialize Express app
const app = express();
const PORT = 5001;

// Initialize Google AI Client
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

// Configure Multer for file uploads in memory
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Setup middleware
app.use(cors());
app.use(express.json());

// --- API ROUTES ---

// Route to START the interview
app.post('/api/interview/start', upload.single('resume'), async (req, res) => {
  try {
    const { jobRole } = req.body;
    
    if (!req.file || !jobRole) {
      return res.status(400).json({ error: 'Resume file and job role are required.' });
    }

    const pdfData = await pdf(req.file.buffer);
    const resumeText = pdfData.text;

    const prompt = `
      You are an expert technical interviewer.
      You are conducting an interview for the role of a "${jobRole}".
      Here is the candidate's resume:
      ---
      ${resumeText}
      ---
      Based on their resume, ask a relevant opening question.
      The question should be about a specific project or skill mentioned.
      Ask only one question.
    `;
    
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const question = response.text();

    res.json({ question });

  } catch (error) {
    console.log("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    console.log("!!!!!!!!!!  AN ERROR OCCURRED   !!!!!!!!!!");
    console.log("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    console.error(error); 
    console.log("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    
    res.status(500).json({ error: 'Failed to process request.' });
  }
});


// Route to handle the NEXT turn in the conversation
app.post('/api/interview/next', async (req, res) => {
  try {
    const { history } = req.body;

    if (!history || !Array.isArray(history) || history.length === 0) {
      return res.status(400).json({ error: 'History is required.' });
    }

    const prompt = `You are an expert technical interviewer. Analyze the user's last answer in the following conversation history.
      Conversation History: ${JSON.stringify(history)}

      Your task is to:
      1.  Determine if the user's last answer is factually correct, complete, and well-structured.
      2.  Provide brief feedback on their answer.
      3.  Provide a short example of a better or more complete answer.
      4.  Ask a relevant follow-up question.

      Respond with a single JSON object in the following format:
      {
        "isCorrect": boolean,
        "feedback": "Your brief feedback here.",
        "correctAnswerSuggestion": "Your example of a better answer here.",
        "nextQuestion": "Your follow-up question here."
      }`;

    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash-latest",
      generationConfig: {
        responseMimeType: "application/json",
      },
    });

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const responseData = JSON.parse(response.text());

    res.json(responseData);

  } catch (error) {
    console.log("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    console.log("!!!!!!!!!!  AN ERROR OCCURRED   !!!!!!!!!!");
    console.log("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    console.error(error); 
    console.log("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    
    res.status(500).json({ error: 'Failed to process request.' });
  }
});

// Add this new route to index.js, before app.listen()

app.post('/api/interview/finish', async (req, res) => {
  try {
    const { history } = req.body;

    if (!history || history.length === 0) {
      return res.status(400).json({ error: 'History is required.' });
    }

    const prompt = `You are a senior hiring manager providing a final evaluation. Analyze the following interview transcript.

      Transcript: ${JSON.stringify(history)}

      Your task is to provide a comprehensive score report. Respond with a single JSON object in the following format:
      {
        "scores": {
          "communication": { "score": number_out_of_10, "justification": "Your brief justification here." },
          "technical_knowledge": { "score": number_out_of_10, "justification": "Your brief justification here." },
          "problem_solving": { "score": number_out_of_10, "justification": "Your brief justification here." }
        },
        "summary": {
          "strengths": ["A list of 2-3 key strengths."],
          "weaknesses": ["A list of 2-3 key areas for improvement."]
        },
        "overallScore": number_out_of_10,
        "finalVerdict": "A concluding remark, e.g., 'Strong candidate, recommended for the next round.'."
      }`;

    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash-latest",
      generationConfig: {
        responseMimeType: "application/json",
      },
    });

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const responseData = JSON.parse(response.text());

    res.json(responseData);

  } catch (error) {
    console.log("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    console.log("!!!!!!!!!!  AN ERROR OCCURRED   !!!!!!!!!!");
    console.log("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    console.error(error); 
    console.log("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    
    res.status(500).json({ error: 'Failed to process request.' });
  }
});


// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});