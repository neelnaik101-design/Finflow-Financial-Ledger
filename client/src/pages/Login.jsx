import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';

const Login = () => {
  const navigate = useNavigate();
  const [authStep, setAuthStep] = useState('login'); 
  const [credentials, setCredentials] = useState({ identifier: '', password: '' });
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleCredentialChange = (e) => {
    setCredentials({ ...credentials, [e.target.name]: e.target.value });
  };

  const handleOtpChange = (e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(value);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post('http://localhost:5000/api/auth/login', {
        identifier: credentials.identifier,
        password: credentials.password
      });

      if (response.data.success) {
        alert("Security code sent to your email!");
        setAuthStep('otp'); 
      }
    } catch (error) {
      alert(error.response?.data?.message || "Login failed. Check server connection.");
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post('http://localhost:5000/api/auth/verify-otp', {
        identifier: credentials.identifier,
        otp: otp
      });

      if (response.data.success) {
        alert("Verification successful!");
        localStorage.setItem('finflow_user', credentials.identifier);
        navigate('/home'); 
      }
    } catch (error) {
      alert(error.response?.data?.message || "Invalid OTP code.");
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:5000/api/auth/register', {
        username: credentials.identifier,
        password: credentials.password
      });
      alert("Account created! You can now log in.");
      setAuthStep('login');
    } catch (error) {
      alert(error.response?.data?.message || "Registration failed.");
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:5000/api/auth/forgot-password', {
        identifier: credentials.identifier
      });
      alert(`Reset link sent to ${credentials.identifier}.`);
      setAuthStep('login');
    } catch (error) {
      alert(error.response?.data?.message || "Something went wrong.");
    }
  };

  return (
    <div className="min-h-screen bg-[#09090E] text-white font-sans flex flex-col justify-center relative overflow-hidden selection:bg-indigo-500/30">
      
      
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none mix-blend-overlay"></div>

      
      <div className="hidden md:flex absolute top-0 w-full p-6 lg:px-12 justify-between items-center z-50 border-b border-white/5 bg-[#09090E]/60 backdrop-blur-xl">
        
        
        <div className="flex items-center gap-3 cursor-pointer group" onClick={() => navigate('/')}>
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/25 group-hover:scale-105 transition-transform duration-300">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5 text-white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12V7H5a2 2 0 010-4h14v4" />
              <path d="M3 15v4a2 2 0 002 2h14v-4" />
              <path d="M12 12v.01" />
            </svg>
          </div>
          <span className="font-black tracking-tight text-2xl text-white">
            Fin<span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Flow</span>
            <span className="text-indigo-500">.</span>
          </span>
        </div>
        
        <div className="flex gap-8 text-sm text-slate-300 font-medium items-center">
          <Link to="/introduce" className="hover:text-white transition-colors">Platform</Link>
          <a href="#" className="hover:text-white transition-colors">Solutions</a>
          <button onClick={() => setAuthStep('login')} className="bg-white/5 border border-white/10 text-white px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-white/10 transition-all">Log In</button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto w-full px-6 lg:px-12 flex flex-col lg:flex-row items-center justify-between gap-16 mt-20 z-10">
        
        <div className="w-full lg:w-5/12 pt-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-6">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
            Secure Enterprise Portal
          </div>
          <h1 className="text-4xl lg:text-6xl font-semibold leading-tight text-white mb-8 tracking-tight">
            Unlock your <br/> <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">financial ledger.</span>
          </h1>

          <div className="w-full relative z-20 min-h-[350px] bg-white/[0.02] border border-white/5 p-8 rounded-3xl shadow-2xl backdrop-blur-xl">
            
            {authStep === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2 block">Email Address</label>
                  <input type="email" name="identifier" placeholder="name@company.com" value={credentials.identifier} onChange={handleCredentialChange} className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder-slate-600" required />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2 block">Create Password</label>
                  <div className="relative">
                    <input type={showPassword ? "text" : "password"} name="password" placeholder="••••••••" value={credentials.password} onChange={handleCredentialChange} className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 pr-11 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder-slate-600" required minLength="8" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3.5 text-slate-400 hover:text-white transition-colors">
                      {showPassword ? (
                        <svg fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                      ) : (
                        <svg fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                      )}
                    </button>
                  </div>
                </div>
                <div className="pt-2 flex flex-col gap-4">
                  <button type="submit" className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-semibold py-3.5 rounded-xl shadow-[0_0_20px_rgba(99,102,241,0.3)] transition-all active:scale-[0.98]">Create Account</button>
                  <p className="text-center text-sm text-slate-400">Already have an account? <button type="button" onClick={() => setAuthStep('login')} className="text-indigo-400 hover:text-indigo-300 font-medium">Log in</button></p>
                </div>
              </form>
            )}

            {authStep === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2 block">Work Email</label>
                  <input type="email" name="identifier" placeholder="name@company.com" value={credentials.identifier} onChange={handleCredentialChange} className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder-slate-600" required />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">Password</label>
                    <button type="button" onClick={() => setAuthStep('forgot')} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium transition">Forgot?</button>
                  </div>
                  <div className="relative">
                    <input type={showPassword ? "text" : "password"} name="password" placeholder="••••••••" value={credentials.password} onChange={handleCredentialChange} className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 pr-11 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder-slate-600" required />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3.5 text-slate-400 hover:text-white transition-colors">
                      {showPassword ? (
                        <svg fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                      ) : (
                        <svg fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                      )}
                    </button>
                  </div>
                </div>
                <div className="pt-2 flex flex-col gap-4">
                  <button type="submit" className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-semibold py-3.5 rounded-xl shadow-[0_0_20px_rgba(99,102,241,0.3)] transition-all active:scale-[0.98]">Continue securely</button>
                  <p className="text-center text-sm text-slate-400">New to FinFlow? <button type="button" onClick={() => setAuthStep('register')} className="text-indigo-400 hover:text-indigo-300 font-medium">Sign up</button></p>
                </div>
              </form>
            )}

            {authStep === 'otp' && (
              <form onSubmit={handleOtpSubmit} className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 text-center">
                <div className="mx-auto w-16 h-16 bg-indigo-500/10 rounded-full flex items-center justify-center mb-4 border border-indigo-500/20">
                  <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-white mb-1">2-Step Verification</h3>
                  <p className="text-slate-400 text-sm mb-6">Enter the 6-digit code sent to <br/><span className="text-white font-medium">{credentials.identifier}</span></p>
                  <input type="text" placeholder="------" value={otp} onChange={handleOtpChange} className="w-full bg-black/40 border border-white/10 rounded-xl py-4 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all text-3xl font-mono tracking-[0.5em] text-center" required />
                </div>
                <div className="pt-2 flex flex-col gap-4">
                  <button type="submit" disabled={otp.length !== 6} className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 disabled:from-slate-700 disabled:to-slate-800 disabled:text-slate-500 text-white font-semibold py-3.5 rounded-xl transition-all active:scale-[0.98]">Verify Authentication</button>
                  <button type="button" onClick={() => setAuthStep('login')} className="text-sm text-slate-400 hover:text-white transition">← Use a different account</button>
                </div>
              </form>
            )}

            {authStep === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div>
                  <h3 className="text-xl font-semibold text-white mb-1">Reset Password</h3>
                  <p className="text-slate-400 text-sm mb-6">We'll send you instructions to reset your password.</p>
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2 block">Email Address</label>
                  <input type="email" name="identifier" placeholder="name@company.com" value={credentials.identifier} onChange={handleCredentialChange} className="w-full bg-black/40 border border-white/10 rounded-xl py-3.5 px-4 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder-slate-600" required />
                </div>
                <div className="pt-2 flex flex-col gap-4">
                  <button type="submit" className="w-full bg-white text-[#0B0F19] hover:bg-slate-200 font-semibold py-3.5 rounded-xl transition-all active:scale-[0.98]">Send Reset Link</button>
                  <button type="button" onClick={() => setAuthStep('login')} className="text-sm text-slate-400 hover:text-white transition">← Back to login</button>
                </div>
              </form>
            )}
          </div>
        </div>

        
        <div className="hidden lg:flex w-full lg:w-6/12 relative justify-end h-[600px] items-center">
          
          <div className="relative w-full max-w-[550px] h-[500px] rounded-[2rem] overflow-hidden shadow-[0_0_50px_rgba(99,102,241,0.2)] border border-white/10 group">
            {/* High-quality abstract finance/tech image from Unsplash */}
            <img 
              src="https://images.unsplash.com/photo-1633158829585-23ba8f7c8caf?q=80&w=2070&auto=format&fit=crop" 
              alt="FinFlow Dashboard" 
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" 
            />
            
            
            <div className="absolute inset-0 bg-gradient-to-t from-[#09090E] via-[#09090E]/40 to-transparent"></div>
            
            
            <div className="absolute bottom-8 left-8 right-8 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl">
              <div className="flex justify-between items-center mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                  <span className="text-white/80 text-xs font-bold uppercase tracking-widest">Enterprise Analytics</span>
                </div>
                <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-400 rounded-full text-[10px] font-black tracking-wider">+24.8% YOY</span>
              </div>
              <div className="text-4xl font-black text-white mt-1">$2.4M <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Processed</span></div>
              
              <div className="w-full bg-white/5 h-1.5 rounded-full mt-5 overflow-hidden">
                <div className="bg-gradient-to-r from-indigo-500 to-purple-500 w-[78%] h-full rounded-full"></div>
              </div>
            </div>
          </div>

          <div className="absolute top-0 right-10 w-40 h-40 bg-indigo-500/30 rounded-full blur-[60px] pointer-events-none"></div>
        </div>
      </div>
    </div>
  );
};

export default Login;