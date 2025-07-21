// src/App.jsx - Complete Code with Voice Input

import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import './App.css';

// --- Set up the Speech Recognition API ---
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = new SpeechRecognition();
recognition.continuous = true;
recognition.interimResults = true;
recognition.lang = 'en-US';

function App() {
  const [jobRole, setJobRole] = useState('');
  const [resumeFile, setResumeFile] = useState(null);
  
  const [messages, setMessages] = useState([]);
  const [userInput, setUserInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [finalScores, setFinalScores] = useState(null);
  
  // --- New state for voice input ---
  const [isListening, setIsListening] = useState(false);

  // --- Effect hook to handle voice recognition events ---
  useEffect(() => {
    const handleListen = (event) => {
      const transcript = Array.from(event.results)
        .map(result => result[0])
        .map(result => result.transcript)
        .join('');
      setUserInput(transcript);
    };

    if (isListening) {
      recognition.start();
      recognition.addEventListener('result', handleListen);
    } else {
      recognition.stop();
      recognition.removeEventListener('result', handleListen);
    }

    return () => {
      recognition.stop();
      recognition.removeEventListener('result', handleListen);
    };
  }, [isListening]);


  const chatEndRef = useRef(null);
  const scrollToBottom = () => chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  useEffect(scrollToBottom, [messages]);

  const handleStartInterview = async (e) => {
    e.preventDefault();
    if (!jobRole || !resumeFile) {
      setError('Please provide both a job role and a resume.');
      return;
    }
    const formData = new FormData();
    formData.append('jobRole', jobRole);
    formData.append('resume', resumeFile);
    setLoading(true);
    setError('');
    try {
      const response = await axios.post('http://localhost:5001/api/interview/start', formData);
      setMessages([{ speaker: 'bot', text: response.data.question }]);
    } catch (err) {
      setError(err.response?.data?.error || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!userInput.trim()) return;
    const userMessage = { speaker: 'user', text: userInput };
    setMessages(prev => [...prev, userMessage]);
    const currentHistory = [...messages, userMessage];
    setUserInput('');
    setLoading(true);
    try {
      const response = await axios.post('http://localhost:5001/api/interview/next', { history: currentHistory });
      const { isCorrect, feedback, correctAnswerSuggestion, nextQuestion } = response.data;
      let newBotMessages = [];
      if (isCorrect === false) {
        newBotMessages.push({ speaker: 'feedback', text: `💡 **Feedback:** ${feedback}\n\n✅ **Suggestion:** ${correctAnswerSuggestion}` });
      }
      newBotMessages.push({ speaker: 'bot', text: nextQuestion });
      setMessages(prev => [...prev, ...newBotMessages]);
    } catch (err) {
      setMessages(prev => [...prev, { speaker: 'bot', text: `Sorry, an error occurred: ${err.response?.data?.error}` }]);
    } finally {
      setLoading(false);
    }
  };

  const handleFinishInterview = async () => {
    setLoading(true);
    try {
      const response = await axios.post('http://localhost:5001/api/interview/finish', { history: messages });
      setFinalScores(response.data);
    } catch (err) {
      setMessages(prev => [...prev, { speaker: 'bot', text: `Sorry, an error occurred while generating scores: ${err.response?.data?.error}` }]);
    } finally {
      setLoading(false);
    }
  };

  const isInterviewStarted = messages.length > 0;

  if (finalScores) {
    return <ScoreReport scores={finalScores} />;
  }

  return (
    <div className="App">
      <h1>AI Interview Practice Buddy</h1>
      {!isInterviewStarted ? (
        <div className="form-container">
          <form onSubmit={handleStartInterview}>
            <input type="text" placeholder="Enter the Job Role" value={jobRole} onChange={(e) => setJobRole(e.target.value)} />
            <input type="file" accept=".pdf" onChange={(e) => setResumeFile(e.target.files[0])} />
            <button type="submit" disabled={loading}>{loading ? 'Analyzing...' : 'Start Interview'}</button>
          </form>
          {error && <p className="error">{error}</p>}
        </div>
      ) : (
        <div className="chat-container">
          <div className="chat-log">
            {messages.map((msg, index) => (
              <div key={index} className={`chat-message ${msg.speaker}`}>
                <ReactMarkdown>{msg.text}</ReactMarkdown>
              </div>
            ))}
            {loading && <div className="chat-message bot"><p><i>Typing...</i></p></div>}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={handleSendMessage} className="chat-form">
            <input type="text" value={userInput} onChange={(e) => setUserInput(e.target.value)} placeholder={isListening ? 'Listening...' : 'Type your answer...'} />
            {/* --- New Microphone Button --- */}
            <button type="button" className={`mic-button ${isListening ? 'listening' : ''}`} onClick={() => setIsListening(prevState => !prevState)}>
              🎤
            </button>
            <button type="submit" disabled={loading}>Send</button>
          </form>
          <button onClick={handleFinishInterview} disabled={loading} className="finish-button">
            {loading ? 'Generating Report...' : 'Finish Interview & Get Scores'}
          </button>
        </div>
      )}
    </div>
  );
}

// ... ScoreReport component remains the same ...
const ScoreReport = ({ scores }) => {
  const { scores: categoryScores, summary, overallScore, finalVerdict } = scores;
  return (
    <div className="score-report">
      <h2>Interview Report</h2>
      <div className="overall-score-card">
        <h3>Overall Score</h3>
        <p className="score-number">{overallScore}<span>/10</span></p>
        <p className="final-verdict">{finalVerdict}</p>
      </div>
      <div className="score-details">
        {Object.entries(categoryScores).map(([key, value]) => (
          <div key={key} className="score-card">
            <h4>{key.replace('_', ' ')}</h4>
            <p className="score-number">{value.score}<span>/10</span></p>
            <p className="justification">{value.justification}</p>
          </div>
        ))}
      </div>
      <div className="summary-section">
        <div className="summary-card">
          <h4>Strengths ✅</h4>
          <ul>{summary.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </div>
        <div className="summary-card">
          <h4>Areas for Improvement</h4>
          <ul>{summary.weaknesses.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </div>
      </div>
    </div>
  );
};


export default App;