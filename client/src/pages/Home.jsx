import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable'; 

// we import Googlr Gemini
import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY; 
const genAI = new GoogleGenerativeAI(API_KEY);

// --- HELPER: NUMBER TO WORDS (INDIAN FORMAT) ---
const numberToWords = (num) => {
    const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    if ((num = num.toString()).length > 9) return 'overflow';
    let n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
    if (!n) return;
    let str = '';
    str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
    str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
    str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
    str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
    str += (n[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) + 'Only' : 'Only';
    return str;
};

const Home = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Dashboard');

  // --- 1. STATE MANAGEMENT & WORKSPACE LOADERS ---
  const currentUserEmail = localStorage.getItem('finflow_user') || 'Guest@finflow.com';
  const displayUsername = currentUserEmail.split('@')[0].toUpperCase();

  const [userData, setUserData] = useState({ 
    name: displayUsername, 
    email: currentUserEmail,
    avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${displayUsername}&backgroundColor=6366f1` 
  });

  const loadAuditLogs = (email, ws) => {
    const savedLogs = localStorage.getItem(`finflow_audits_${email}_${ws}`);
    return savedLogs ? JSON.parse(savedLogs) : [];
  };

  const loadBankBalance = (email, ws) => {
    const saved = localStorage.getItem(`finflow_bank_${email}_${ws}`);
    return saved ? Number(saved) : (ws === 'Enterprise Ledger' ? 1250000 : 85000);
  };

  const loadTaxGoals = (email, ws) => {
    const saved = localStorage.getItem(`finflow_taxes_${email}_${ws}`);
    return saved ? JSON.parse(saved) : (ws === 'Enterprise Ledger' ? { forecast: 385000, target: 284000 } : { forecast: 120000, target: 95000 });
  };

  const loadCompanyProfile = (email, ws) => {
      const saved = localStorage.getItem(`finflow_company_${email}_${ws}`);
      return saved ? JSON.parse(saved) : {
          companyName: '', subtitle: '', address: '', gst: '', bankName: '', accountNo: '', ifsc: '', taxProfile: 'Individual'
      };
  };

  // Core Data States
  const [activeWorkspace, setActiveWorkspace] = useState('Enterprise Ledger');
  const [transactions, setTransactions] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]); 
  const [auditLogs, setAuditLogs] = useState(loadAuditLogs(currentUserEmail, 'Enterprise Ledger'));
  const [bankBalance, setBankBalance] = useState(loadBankBalance(currentUserEmail, 'Enterprise Ledger'));
  const [taxGoals, setTaxGoals] = useState(loadTaxGoals(currentUserEmail, 'Enterprise Ledger'));
  const [companyProfile, setCompanyProfile] = useState(loadCompanyProfile(currentUserEmail, 'Enterprise Ledger'));

  // UI States
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState('up'); 
  // FIX: Added 'date' to formData state to fix the manual upload date issue
  const [formData, setFormData] = useState({ date: new Date().toISOString().split('T')[0], description: '', client: '', category: 'Operations', amount: '', currency: 'INR', status: 'Paid', receipt: null });
  
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [invoiceData, setInvoiceData] = useState({ 
      clientName: '', clientAddress: '', clientGst: '', invoiceNo: `INV-${Math.floor(Math.random() * 10000)}`,
      items: [{ description: '', unit: 'Nos', qty: 1, rate: 0 }] 
  });
  
  // New Statement Upload States
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);
  const [isStatementScanning, setIsStatementScanning] = useState(false);

  // Chatbot State
  const [isStrategyModalOpen, setIsStrategyModalOpen] = useState(false);
  
  const [isAddSubModalOpen, setIsAddSubModalOpen] = useState(false);
  const [newSubData, setNewSubData] = useState({ service: '', amount: '', usage: 'Medium' });
  const [isScanning, setIsScanning] = useState(false); 
  const [exchangeRates, setExchangeRates] = useState({ USD: 83.5, EUR: 90.2, GBP: 105.1, AED: 22.7, CAD: 61.4, INR: 1 }); 

  // Chat AI States
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([
    { role: 'ai', text: `Hello ${userData.name}! I am your FinFlow Tax Advisor. Ask me anything about lowering your tax liability or managing your cashflow.` }
  ]);
  const [isChatTyping, setIsChatTyping] = useState(false);
  const [aiInsightText, setAiInsightText] = useState("Click the button below to generate a real-time CFO analysis of your current ledger.");

  // Menus
  const userMenuRef = useRef();
  const notifMenuRef = useRef();
  const workspaceMenuRef = useRef();
  
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(false);
  
  // Settings States
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [tempProfileName, setTempProfileName] = useState(userData.name); 
  const [tempProfileImage, setTempProfileImage] = useState(userData.avatar);
  const [tempCompanyProfile, setTempCompanyProfile] = useState(companyProfile);

  const currencyOptions = [
    { code: 'INR', symbol: '₹' }, { code: 'USD', symbol: '$' }, { code: 'EUR', symbol: '€' },
    { code: 'GBP', symbol: '£' }, { code: 'AED', symbol: 'د.إ' }, { code: 'CAD', symbol: 'C$' }
  ];
  const COLORS = ['#8B5CF6', '#10B981', '#F43F5E', '#F59E0B', '#3B82F6', '#6366F1'];

  // --- 2. FETCH DATA & EFFECTS ---
  const fetchData = async () => {
    try {
      const res = await axios.get(`http://localhost:5000/api/transactions?email=${userData.email}&workspace=${activeWorkspace}`);
      if (res.data.success) {
          const filteredData = res.data.data.filter(t => 
              t.workspace === activeWorkspace || (!t.workspace && activeWorkspace === 'Enterprise Ledger')
          );
          setTransactions(filteredData);
      }
    } catch (err) { console.error("Tx Fetch Error:", err); } finally { setTimeout(() => setLoading(false), 500); }
  };

  const fetchSubscriptions = async () => {
      try {
          const res = await axios.get(`http://localhost:5000/api/subscriptions?email=${userData.email}&workspace=${activeWorkspace}`);
          if (res.data.success) {
              setSubscriptions(res.data.data);
          }
      } catch (err) { console.error("Sub Fetch Error:", err); }
  };

  useEffect(() => { 
    if (!localStorage.getItem('finflow_user')) navigate('/');
    else {
        fetchData(); 
        fetchSubscriptions();
        if (auditLogs.length === 0) logAudit('User Session Authenticated', 'info'); 
    }
  }, [activeWorkspace]);

  useEffect(() => {
    localStorage.setItem(`finflow_audits_${userData.email}_${activeWorkspace}`, JSON.stringify(auditLogs));
    localStorage.setItem(`finflow_bank_${userData.email}_${activeWorkspace}`, bankBalance.toString());
    localStorage.setItem(`finflow_taxes_${userData.email}_${activeWorkspace}`, JSON.stringify(taxGoals));
    localStorage.setItem(`finflow_company_${userData.email}_${activeWorkspace}`, JSON.stringify(companyProfile));
  }, [auditLogs, bankBalance, taxGoals, companyProfile, userData.email, activeWorkspace]);

  useEffect(() => {
    function handleClickOutside(event) { 
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) setIsUserMenuOpen(false); 
      if (notifMenuRef.current && !notifMenuRef.current.contains(event.target)) setIsNotifOpen(false);
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(event.target)) setIsWorkspaceOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // --- 3. HANDLERS & LOGIC ---

  const handleWorkspaceSwitch = (newWorkspace) => {
      if (newWorkspace === activeWorkspace) return;
      
      setLoading(true);
      setTransactions([]);
      setSubscriptions([]);
      
      setActiveWorkspace(newWorkspace);
      const newCompanyProfile = loadCompanyProfile(userData.email, newWorkspace);
      
      setAuditLogs(loadAuditLogs(userData.email, newWorkspace));
      setBankBalance(loadBankBalance(userData.email, newWorkspace));
      setTaxGoals(loadTaxGoals(userData.email, newWorkspace));
      setCompanyProfile(newCompanyProfile);
      setTempCompanyProfile(newCompanyProfile);
      
      setIsWorkspaceOpen(false);
      
      setAuditLogs(prev => [{
          id: Date.now(),
          timestamp: new Date().toISOString(),
          action: `Switched Identity to: ${newWorkspace}`,
          user: userData.email,
          ip: `192.168.1.${Math.floor(Math.random() * 200) + 10}`,
          severity: 'info'
      }, ...prev]);
  };

  const logAudit = (action, severity = 'info') => {
      const newLog = {
          id: Date.now(),
          timestamp: new Date().toISOString(),
          action,
          user: userData.email,
          ip: `192.168.1.${Math.floor(Math.random() * 200) + 10}`,
          severity
      };
      setAuditLogs(prev => [newLog, ...prev]);
  };

  // Ai Scanner statement kaise kaam karta haii 
  const handleStatementUpload = async (e) => {
    const file = e.target.files[0];
    if(!file) return;

    e.target.value = null; // Reset input

    setIsStatementScanning(true);

    try {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onloadend = async () => {
            try {
                const base64Data = reader.result.split(',')[1];
                const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
                
                // Force safe MIME type so Windows PDFs aren't rejected
                const safeMimeType = file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : file.type;

                const prompt = `
                    Analyze this bank statement image or document. Extract every single transaction listed.
                    Return ONLY a valid JSON array of objects with the following exact keys:
                    - "date" (string: The transaction date in YYYY-MM-DD format)
                    - "description" (string: A brief description of the transaction)
                    - "client" (string: Infer the vendor, sender, or entity name)
                    - "amount" (number: The absolute monetary value)
                    - "type" (string: MUST be exactly "up" if it is a credit/deposit/revenue, or "down" if it is a debit/withdrawal/expense)
                    - "category" (string: Categorize as exactly one of these three: "Operations", "Marketing", or "IT/R&D")
                    
                    Do not include markdown formatting like \`\`\`json. Return the raw array only.
                `;

                const result = await model.generateContent([
                    prompt,
                    { inlineData: { data: base64Data, mimeType: safeMimeType } }
                ]);

                const responseText = result.response.text();
                const cleanedText = responseText.replace(/```json/g, "").replace(/```/g, "").trim();
                const transactionsArray = JSON.parse(cleanedText);

                if (!Array.isArray(transactionsArray) || transactionsArray.length === 0) {
                    throw new Error("No transactions found in the statement.");
                }

                let successCount = 0;
                let totalNetChange = 0;

                for (const tx of transactionsArray) {
                    await axios.post('http://localhost:5000/api/transactions', {
                        date: tx.date || new Date().toISOString(), // Use extracted date!
                        description: tx.description || 'Statement Record',
                        client: tx.client || 'Bank Entity',
                        category: tx.category || 'Operations',
                        amount: Number(tx.amount),
                        baseAmount: Number(tx.amount),
                        currency: 'INR',
                        status: 'Paid',
                        type: tx.type,
                        userEmail: userData.email,
                        workspace: activeWorkspace 
                    });
                    
                    successCount++;
                    if (tx.type === 'up') totalNetChange += Number(tx.amount);
                    if (tx.type === 'down') totalNetChange -= Number(tx.amount);
                }

                setBankBalance(prev => prev + totalNetChange); 
                fetchData(); 
                setIsStatementModalOpen(false);
                logAudit(`AI Statement Sync: Processed ${successCount} automated entries`, 'info');
                alert(`Successfully extracted and synced ${successCount} transactions from your statement!`);
                
            } catch (apiError) {
                console.error("Gemini Processing Error:", apiError);
                alert(`AI Processing Error: ${apiError.message}`);
                setIsStatementScanning(false);
            }
        };
    } catch (error) {
        console.error("Statement Scan Error:", error);
        alert("Could not read the file from your computer.");
        setIsStatementScanning(false);
    }
  };

  const simulateCronJobs = async () => {
      if (!window.confirm("Simulate 1st of the month billing? This will process all Active subscriptions and deduct from your ledger.")) return;
      
      logAudit('Triggered Manual CRON Billing Cycle', 'warning');
      const activeSubs = subscriptions.filter(s => s.status !== 'Idle Alert');
      let successCount = 0;
      
      for (const sub of activeSubs) {
          try {
              await axios.post('http://localhost:5000/api/transactions', {
                  description: `${sub.service} (Auto-Billed)`,
                  client: sub.service,
                  category: 'IT/R&D',
                  amount: Number(sub.amount),
                  baseAmount: Number(sub.amount),
                  currency: 'INR',
                  status: 'Paid',
                  type: 'down',
                  userEmail: userData.email,
                  workspace: activeWorkspace 
              });
              successCount++;
          } catch (e) { console.error("Cron failed for", sub.service); }
      }
      
      if (successCount > 0) {
          alert(`Cron Job Complete: Successfully billed ${successCount} subscriptions.`);
          logAudit(`CRON SUCCESS: Processed ${successCount} automated payments`, 'info');
          fetchData(); 
      }
  };

  const openModal = (type) => { setModalType(type); setIsModalOpen(true); };
  
  const closeModal = () => { 
      setIsModalOpen(false); 
      // FIX: Resetting date properly when closing
      setFormData({ date: new Date().toISOString().split('T')[0], description: '', client: '', category: 'Operations', amount: '', currency: 'INR', status: 'Paid', receipt: null }); 
  };
  
  const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleReceiptUpload = (e) => {
      const file = e.target.files[0];
      if(file && modalType === 'down') {
          setIsScanning(true);
          setTimeout(() => {
              setIsScanning(false);
              setFormData(prev => ({ ...prev, description: 'Server Scaling', client: 'Amazon Web Services (AWS)', amount: '15000', category: 'IT/R&D', currency: 'INR' }));
          }, 2500);
      }
  };

  const handleSubmitTransaction = async (e) => {
    e.preventDefault();
    try {
      const rate = exchangeRates[formData.currency] || 1;
      const baseAmount = Number(formData.amount) * rate;
      const payload = { ...formData, amount: Number(formData.amount), baseAmount: baseAmount, type: modalType, userEmail: userData.email, workspace: activeWorkspace };
      const response = await axios.post('http://localhost:5000/api/transactions', payload);
      if (response.data.success) { 
          fetchData(); 
          closeModal(); 
          logAudit(`Logged ${modalType === 'up' ? 'Revenue' : 'Expense'} Status: ${formData.status}`, 'info');
      }
    } catch (err) { 
        console.error("TRANSACTION ERROR:", err);
        alert(`Error saving transaction: ${err.response?.data?.message || err.message}`); 
    }
  };

  const handleMarkAsPaid = async (id, clientName) => {
      try {
          const response = await axios.put(`http://localhost:5000/api/transactions/${id}`, { status: 'Paid' });
          if (response.data.success) {
              fetchData(); 
              logAudit(`Marked Invoice Paid for: ${clientName}`, 'info');
              alert(`Invoice for ${clientName} marked as PAID!`);
          }
      } catch (err) {
          console.error("Update Status Error:", err);
          alert("Could not update status. Please ensure your backend is restarted.");
      }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Permanently delete this transaction?")) {
      try { 
          await axios.delete(`http://localhost:5000/api/transactions/${id}`); 
          fetchData(); 
          logAudit(`Deleted Transaction Record ID: ${id}`, 'warning');
      } catch (err) { 
          alert(`Failed to delete: ${err.response?.data?.message || err.message}`);
      }
    }
  };

  // FIX: Added Handle Delete All Function for Ledger
  const handleDeleteAll = async () => {
    if (window.confirm("WARNING: Are you sure you want to delete ALL transactions in this workspace? This action CANNOT be undone.")) {
      setLoading(true);
      try {
        // Fallback to loop deletion in case backend doesn't have a bulk delete route set up.
        for (const t of transactions) {
           await axios.delete(`http://localhost:5000/api/transactions/${t._id}`);
        }
        fetchData();
        logAudit(`Deleted ALL Transaction Records in ${activeWorkspace}`, 'warning');
        alert("All transactions deleted successfully.");
      } catch (err) {
        alert(`Failed to delete all transactions: ${err.message}`);
      } finally {
        setLoading(false);
      }
    }
  };

  // REAL PDF GENERATION: Tax Compliance Bundle
  const exportTaxDocument = () => {
      try {
          const doc = new jsPDF();
          const pageWidth = doc.internal.pageSize.getWidth();

          doc.setTextColor(99, 102, 241); 
          doc.setFontSize(22);
          doc.setFont("helvetica", "bold");
          doc.text("FINFLOW TAX COMPLIANCE REPORT", pageWidth / 2, 20, { align: 'center' });

          doc.setTextColor(100, 100, 100);
          doc.setFontSize(11);
          doc.setFont("helvetica", "normal");
          doc.text(`Entity: ${companyProfile.companyName || userData.name}`, pageWidth / 2, 28, { align: 'center' });
          doc.text(`Tax Framework: ${companyProfile.taxProfile || 'Individual'}`, pageWidth / 2, 34, { align: 'center' });
          doc.text(`Generated on: ${new Date().toLocaleDateString('en-GB')}`, pageWidth / 2, 40, { align: 'center' });

          doc.line(14, 45, pageWidth - 14, 45); 

          doc.setTextColor(0, 0, 0);
          doc.setFontSize(14);
          doc.setFont("helvetica", "bold");
          doc.text("Financial Summary (Year-to-Date)", 14, 55);

          doc.setFontSize(11);
          doc.setFont("helvetica", "normal");
          doc.text(`Total Gross Revenue: ${formatCurrency(rawRevenue)}`, 14, 65);
          doc.text(`Total Deductible Expenses: ${formatCurrency(rawExpenses)}`, 14, 73);
          doc.text(`Net Taxable Profit: ${formatCurrency(rawProfit)}`, 14, 81);
          
          doc.setFont("helvetica", "bold");
          doc.setTextColor(244, 63, 94); 
          doc.text(`Estimated Tax Liability: ${formatCurrency(actualTaxLiability)}`, 14, 91);

          const tableBody = transactions.map(t => [
              formatDate(t.date),
              t.description,
              t.category || 'General',
              t.type === 'up' ? 'Credit' : 'Debit',
              t.type === 'up' ? `+ ${t.amount}` : `- ${t.amount}`
          ]);

          autoTable(doc, {
              startY: 105,
              head: [['Date', 'Description', 'Category', 'Type', 'Amount (INR)']],
              body: tableBody,
              headStyles: { fillColor: [99, 102, 241], textColor: [255, 255, 255], fontStyle: 'bold' },
              styles: { fontSize: 9, cellPadding: 4 },
              alternateRowStyles: { fillColor: [245, 245, 250] },
              columnStyles: {
                  0: { cellWidth: 25 },
                  3: { cellWidth: 20 },
                  4: { cellWidth: 30, halign: 'right', fontStyle: 'bold' }
              }
          });

          const safeName = (companyProfile.companyName || activeWorkspace).replace(/\s+/g, '_');
          doc.save(`Tax_Compliance_${safeName}.pdf`);
          
          logAudit('Generated Formal Tax Compliance Document PDF', 'info');

      } catch (error) {
          console.error("PDF Generation Error:", error);
          alert("There was an error generating your PDF document.");
      }
  };

  const exportToCSV = () => {
    const headers = ['Date', 'Entity Name', 'Client/Vendor', 'Category', 'Currency', 'Original Amount', 'INR Base Amount', 'Type', 'Status'];
    const rows = transactions.map(t => [
      // FIX: Changed Date format to ISO so Excel correctly displays it without ######## error
      new Date(t.date || Date.now()).toISOString().split('T')[0], 
      `"${t.description}"`,
      `"${t.client}"`,
      t.category,
      t.currency,
      t.amount,
      t.baseAmount,
      t.type === 'up' ? 'Revenue' : 'Expense',
      t.status
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `FinFlow_Ledger_${activeWorkspace.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    logAudit('Exported Full Ledger Database to CSV', 'info');
  };

  const openSettingsModal = () => {
      setTempProfileName(userData.name);
      setTempProfileImage(userData.avatar);
      setTempCompanyProfile(companyProfile); 
      setIsSettingsModalOpen(true);
      setIsUserMenuOpen(false);
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onloadend = () => setTempProfileImage(reader.result);
        reader.readAsDataURL(file);
    }
  };

  const saveProfileSettings = (e) => {
    e.preventDefault();
    if (!tempProfileName.trim()) return alert("Name cannot be empty");
    setUserData({ ...userData, name: tempProfileName.toUpperCase(), avatar: tempProfileImage });
    setCompanyProfile(tempCompanyProfile); 
    logAudit('Modified Profile & Company Billing Configurations', 'warning');
    setIsSettingsModalOpen(false);
  };

  const handleSignOut = () => { 
    logAudit('User Terminated Session (Logout)', 'warning');
    localStorage.removeItem('finflow_user');
    navigate('/'); 
  };
  
  const handleInvoiceInfoChange = (e) => setInvoiceData({ ...invoiceData, [e.target.name]: e.target.value });
  
  const handleInvoiceItemChange = (index, field, value) => {
    const newItems = [...invoiceData.items];
    newItems[index][field] = value;
    setInvoiceData({ ...invoiceData, items: newItems });
  };
  
  const addInvoiceItem = () => setInvoiceData({ ...invoiceData, items: [...invoiceData.items, { description: '', unit: 'Nos', qty: 1, rate: 0 }] });
  
  const downloadInvoice = () => {
    try {
      if (!invoiceData.clientName) return alert("Please enter a Client Name");
      
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      
      doc.setTextColor(200, 0, 0); 
      doc.setFontSize(22); 
      doc.setFont("helvetica", "bold"); 
      const compName = companyProfile.companyName || 'COMPANY NAME';
      doc.text(compName.toUpperCase(), pageWidth / 2, 20, { align: 'center' });
      
      doc.setTextColor(0, 0, 0); 
      doc.setFontSize(11); 
      doc.text(companyProfile.subtitle || '', pageWidth / 2, 27, { align: 'center' });
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(companyProfile.address || '', pageWidth / 2, 33, { align: 'center' });
      
      doc.setFont("helvetica", "bold");
      doc.text("PROFORMA INVOICE", pageWidth / 2, 40, { align: 'center' });
      doc.line(pageWidth / 2 - 25, 41, pageWidth / 2 + 25, 41); 

      doc.setDrawColor(0);
      doc.setLineWidth(0.5);
      doc.rect(14, 45, pageWidth - 28, 30); 
      doc.line(140, 45, 140, 75); 
      doc.line(140, 55, pageWidth - 14, 55); 
      doc.line(140, 65, pageWidth - 14, 65); 

      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text(invoiceData.clientName.toUpperCase(), 16, 52);
      doc.setFont("helvetica", "normal");
      doc.text(invoiceData.clientAddress || '', 16, 58, { maxWidth: 120 });
      doc.setFont("helvetica", "bold");
      doc.text(`GST - ${invoiceData.clientGst.toUpperCase() || 'URD'}`, 16, 72);

      doc.text(`Invoice No. ${invoiceData.invoiceNo}`, 142, 51);
      doc.text(`Date. ${new Date().toLocaleDateString('en-GB')}`, 142, 61);

      const tableBody = invoiceData.items.filter(item => item.description.trim() !== "").map((item, index) => [
          index + 1, 
          item.description, 
          item.unit,
          item.qty,
          Number(item.rate).toFixed(2),
          (item.qty * item.rate).toFixed(2)
      ]);

      const subtotal = invoiceData.items.reduce((sum, item) => sum + (item.qty * item.rate), 0);
      const cgst = subtotal * 0.09;
      const sgst = subtotal * 0.09;
      const grandTotal = subtotal + cgst + sgst;

      autoTable(doc, { 
          startY: 80, 
          head: [['Sr. No.', 'Particulars', 'Unit', 'Quantity', 'SITC Rate', 'Total']], 
          body: tableBody, 
          foot: [
              ['', 'Total', '', '', '', subtotal.toFixed(2)],
              ['', '', '', '', 'CGST 9%', cgst.toFixed(2)],
              ['', '', '', '', 'SGST 9%', sgst.toFixed(2)],
              ['', 'Grand Total', '', '', '', grandTotal.toFixed(2)]
          ], 
          headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: 'bold' }, 
          footStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold' },
          theme: 'grid',
          columnStyles: {
            0: { cellWidth: 15, halign: 'center' },
            1: { cellWidth: 85 },
            2: { cellWidth: 15, halign: 'center' },
            3: { cellWidth: 20, halign: 'center' },
            4: { cellWidth: 22, halign: 'right' },
            5: { cellWidth: 25, halign: 'right' },
          }
      });

      const finalY = doc.lastAutoTable.finalY + 10;
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text(`Amount in Words: INR ${numberToWords(Math.round(grandTotal))}`, 14, finalY);
      
      doc.setFontSize(9);
      doc.text("Bank Details:", 14, finalY + 10);
      doc.setFont("helvetica", "normal");
      doc.text(`Bank Name: ${companyProfile.bankName || ''}`, 14, finalY + 15);
      doc.text(`A/C No: ${companyProfile.accountNo || ''}`, 14, finalY + 20);
      doc.text(`IFSC Code: ${companyProfile.ifsc || ''}`, 14, finalY + 25);
      
      doc.setFont("helvetica", "bold");
      doc.text(`For ${compName}`, pageWidth - 14, finalY + 10, { align: 'right' });
      doc.text("Authorised Signatory", pageWidth - 14, finalY + 30, { align: 'right' });

      doc.save(`Invoice_${invoiceData.clientName.replace(/\s+/g, '_')}.pdf`);
      
      logAudit(`Generated Formal Tax Invoice for: ${invoiceData.clientName}`, 'info');
      setIsInvoiceModalOpen(false);
      setInvoiceData({ clientName: '', clientAddress: '', clientGst: '', invoiceNo: `INV-${Math.floor(Math.random() * 10000)}`, items: [{ description: '', unit: 'Nos', qty: 1, rate: 0 }] }); 
    } catch (error) { console.error(error); alert("Error generating PDF."); }
  };

  const handleAddSubscription = async (e) => {
      e.preventDefault();
      if(!newSubData.service || !newSubData.amount) return;
      
      const payload = {
          service: newSubData.service,
          amount: Number(newSubData.amount),
          status: newSubData.usage === 'None' ? 'Idle Alert' : 'Active',
          usage: newSubData.usage,
          userEmail: userData.email,
          workspace: activeWorkspace
      };

      try {
          const res = await axios.post('http://localhost:5000/api/subscriptions', payload);
          if(res.data.success) {
              fetchSubscriptions();
              logAudit(`Created Tracking Policy for Subscription: ${newSubData.service}`, 'info');
              setIsAddSubModalOpen(false); 
              setNewSubData({ service: '', amount: '', usage: 'Medium' });
          }
      } catch (err) { 
          console.error("SUBSCRIPTION ERROR:", err);
          alert(`Error saving subscription: ${err.response?.data?.message || err.message}`); 
      }
  };

  const handleDeleteSubscription = async (id) => { 
    if(window.confirm("Remove this subscription from tracking?")) {
        try {
            await axios.delete(`http://localhost:5000/api/subscriptions/${id}`);
            fetchSubscriptions();
            logAudit(`Cancelled/Removed Subscription Tracking ID: ${id}`, 'warning');
        } catch (err) { alert(`Failed to delete: ${err.response?.data?.message || err.message}`); }
    }
  };

  // --- 4. CALCULATIONS & DYNAMIC 2025 TAX ENGINE ---
  const rawRevenue = transactions.filter(t => t.type === 'up').reduce((s, t) => s + (t.baseAmount || t.amount), 0);
  const rawExpenses = transactions.filter(t => t.type === 'down').reduce((s, t) => s + (t.baseAmount || t.amount), 0);
  const rawProfit = rawRevenue - rawExpenses;
  const totalMonthlySubCost = subscriptions.reduce((sum, sub) => sum + Number(sub.amount), 0);
  const annualSubCost = totalMonthlySubCost * 12;
  const idleCost = subscriptions.filter(sub => sub.status === 'Idle Alert').reduce((sum, sub) => sum + Number(sub.amount), 0);

  const pendingInvoices = transactions.filter(t => t.status === 'Pending' && t.type === 'up');
  const totalPendingRevenue = pendingInvoices.reduce((sum, t) => sum + (t.baseAmount || t.amount), 0);
  
  const avgMonthlyBurn = rawExpenses > 0 ? (rawExpenses / 3) : 50000; 
  const runwayMonths = (bankBalance / avgMonthlyBurn).toFixed(1);

  // --- REAL API LOGIC: FINFLOW AI INSIGHT (MANUAL TRIGGER) ---
  const fetchSmartInsight = async () => {
      try {
          setAiInsightText("Analyzing your ledger with Gemini AI...");
          const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
          
          const prompt = `
              You are an expert CFO AI analyzing a business dashboard.
              Current Financials: 
              - Total Revenue: ₹${rawRevenue}
              - Total Expenses: ₹${rawExpenses}
              - Runway: ${runwayMonths} months
              - Idle Subscription Bleed: ₹${idleCost}
              
              Provide a single, punchy, 2-sentence actionable financial insight. 
              Do not use greetings. Be direct, professional, and highlight any warnings (like low runway or idle costs) or praise healthy surpluses.
          `;

          const result = await model.generateContent(prompt);
          setAiInsightText(result.response.text());
      } catch (error) {
          console.error("Gemini API Error for Insight:", error);
          setAiInsightText("AI Insight unavailable. Please check your API key or network connection.");
      }
  };

  // --- REAL API LOGIC: AI ADVISOR CHAT ---
  const handleChatSubmit = async (e) => {
      e.preventDefault();
      if (!chatInput.trim()) return;
      
      const userQuestion = chatInput;
      const newMessages = [...chatMessages, { role: 'user', text: userQuestion }];
      setChatMessages(newMessages);
      setChatInput('');
      setIsChatTyping(true);

      try {
          const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" }); 
          
          const systemContext = `
              You are FinFlow AI, an expert financial and tax advisor.
              Your client is ${userData.name}. Their tax profile is ${companyProfile.taxProfile || 'Individual'}.
              Here is their current live financial data:
              - Revenue YTD: ₹${rawRevenue}
              - Expenses YTD: ₹${rawExpenses}
              - Net Profit: ₹${rawProfit}
              - Estimated Runway: ${runwayMonths} months
              - Money wasted on idle subscriptions: ₹${idleCost}

              Answer the user's question accurately based ONLY on this context and current 2025 Indian tax laws. Keep it concise, helpful, and format with bullet points if necessary.
              
              User Question: ${userQuestion}
          `;

          const result = await model.generateContent(systemContext);
          const aiResponse = result.response.text();

          setChatMessages([...newMessages, { role: 'ai', text: aiResponse }]);
      } catch (error) {
          console.error("Gemini API Chat Error:", error);
          setChatMessages([...newMessages, { role: 'ai', text: "⚠️ I am having trouble connecting to the Gemini API. Please ensure your API key is correct and active." }]);
      } finally {
          setIsChatTyping(false);
          logAudit(`Consulted Live Gemini AI Advisor`, 'info');
      }
  };

  const dynamicNotifications = [];
  if (idleCost > 0) dynamicNotifications.push({ icon: '⚠️', title: 'Idle Subscriptions', text: `You are bleeding ₹${idleCost}/mo on unused software.`});
  if (pendingInvoices.length > 0) dynamicNotifications.push({ icon: '⏳', title: 'Unpaid Invoices', text: `You have ${pendingInvoices.length} clients owing you money.`});
  if (rawRevenue > 0) dynamicNotifications.push({ icon: '✅', title: 'Ledger Synced', text: 'All blockchain and local transactions reconciled.'});

  // COMPREHENSIVE 2025 DYNAMIC TAX ENGINE
  const calculateNewTax = () => {
    if (rawProfit <= 0) return 0;
    const tp = companyProfile.taxProfile || 'Individual';
    let taxableIncome = rawProfit;

    if (tp === 'Corporate') return taxableIncome * 0.25; 
    if (tp === 'ForeignCorp') return taxableIncome * 0.40;
    if (tp === 'LLP' || tp === 'Trust') return taxableIncome * 0.30;
    if (tp === '44ADA') taxableIncome = rawRevenue * 0.50; 
    if (tp === '44AD') taxableIncome = rawRevenue * 0.08; 

    if (tp === 'IndividualOld') {
        if (taxableIncome <= 250000) return 0;
        let tax = 0;
        if (taxableIncome > 250000) tax += Math.min(taxableIncome - 250000, 250000) * 0.05;
        if (taxableIncome > 500000) tax += Math.min(taxableIncome - 500000, 500000) * 0.20;
        if (taxableIncome > 1000000) tax += (taxableIncome - 1000000) * 0.30;
        return tax;
    }

    if (taxableIncome <= 750000) return 0; 
    let tax = 0;
    if (taxableIncome > 300000) tax += Math.min(taxableIncome - 300000, 400000) * 0.05; 
    if (taxableIncome > 700000) tax += Math.min(taxableIncome - 700000, 300000) * 0.10; 
    if (taxableIncome > 1000000) tax += Math.min(taxableIncome - 1000000, 200000) * 0.15; 
    if (taxableIncome > 1200000) tax += Math.min(taxableIncome - 1200000, 300000) * 0.20; 
    if (taxableIncome > 1500000) tax += (taxableIncome - 1500000) * 0.30; 
    return tax;
  };

  const actualTaxLiability = calculateNewTax();
  const advanceTaxDue = actualTaxLiability * 0.15; 
  
  let currentSlab = "0%"; let nextSlabLimit = 300000; let bracketProgress = 0;
  const tp = companyProfile.taxProfile || 'Individual';
  
  if (tp === 'Corporate' || tp === 'ForeignCorp' || tp === 'LLP' || tp === 'Trust') { 
      currentSlab = tp === 'ForeignCorp' ? "40%" : tp === 'Corporate' ? "25%" : "30%"; 
      nextSlabLimit = null; 
      bracketProgress = 100; 
  } else if (tp === 'IndividualOld') {
      let evalIncome = rawProfit;
      if (evalIncome <= 250000) { currentSlab = "0%"; nextSlabLimit = 250000; bracketProgress = (evalIncome / 250000) * 100; }
      else if (evalIncome <= 500000) { currentSlab = "5%"; nextSlabLimit = 500000; bracketProgress = ((evalIncome - 250000) / 250000) * 100; }
      else if (evalIncome <= 1000000) { currentSlab = "20%"; nextSlabLimit = 1000000; bracketProgress = ((evalIncome - 500000) / 500000) * 100; }
      else { currentSlab = "30%"; nextSlabLimit = null; bracketProgress = 100; }
  } else {
      let evalIncome = tp === '44ADA' ? rawRevenue * 0.50 : tp === '44AD' ? rawRevenue * 0.08 : rawProfit;
      if (evalIncome <= 300000) { currentSlab = "0%"; nextSlabLimit = 300000; bracketProgress = (evalIncome / 300000) * 100; }
      else if (evalIncome <= 700000) { currentSlab = "5%"; nextSlabLimit = 700000; bracketProgress = ((evalIncome - 300000) / 400000) * 100; }
      else if (evalIncome <= 1000000) { currentSlab = "10%"; nextSlabLimit = 1000000; bracketProgress = ((evalIncome - 700000) / 300000) * 100; }
      else if (evalIncome <= 1200000) { currentSlab = "15%"; nextSlabLimit = 1200000; bracketProgress = ((evalIncome - 1000000) / 200000) * 100; }
      else if (evalIncome <= 1500000) { currentSlab = "20%"; nextSlabLimit = 1500000; bracketProgress = ((evalIncome - 1200000) / 300000) * 100; }
      else { currentSlab = "30%"; nextSlabLimit = null; bracketProgress = 100; }
  }

  const expenseByCategory = useMemo(() => {
    const categories = {};
    transactions.filter(t => t.type === 'down').forEach(t => { const cat = t.category || 'Operations'; categories[cat] = (categories[cat] || 0) + (t.baseAmount || t.amount); });
    return Object.keys(categories).map(key => ({ name: key, value: categories[key] }));
  }, [transactions]);

  const topClients = useMemo(() => {
    const clients = {};
    transactions.filter(t => t.type === 'up').forEach(t => { const clientName = t.client || 'Unknown Client'; clients[clientName] = (clients[clientName] || 0) + (t.baseAmount || t.amount); });
    return Object.keys(clients).map(key => ({ name: key, value: clients[key] })).sort((a, b) => b.value - a.value).slice(0, 5);
  }, [transactions]);

  const chartData = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentMonth = new Date().getMonth();
    const last6Months = [];
    
    for (let i = 5; i >= 0; i--) {
      let d = new Date();
      d.setMonth(currentMonth - i);
      last6Months.push(monthNames[d.getMonth()]);
    }

    const monthlyData = {};
    last6Months.forEach(m => monthlyData[m] = { name: m, income: 0, expense: 0 });

    transactions.forEach(t => {
      const date = new Date(t.date || Date.now());
      const mName = monthNames[date.getMonth()];
      if (monthlyData[mName]) {
        if (t.type === 'up') monthlyData[mName].income += (t.baseAmount || t.amount);
        if (t.type === 'down') monthlyData[mName].expense += (t.baseAmount || t.amount);
      }
    });

    return Object.values(monthlyData);
  }, [transactions]);

  const potentialDeductions = transactions.filter(t => t.type === 'down' && ['Operations', 'Marketing', 'IT/R&D'].includes(t.category)).reduce((sum, t) => sum + (t.baseAmount || t.amount), 0);

  const formatCurrency = (num) => '₹' + Math.floor(num).toLocaleString();
  const formatOriginal = (num, code) => { const sym = currencyOptions.find(c => c.code === code)?.symbol || ''; return sym + Number(num).toLocaleString(); };
  const formatDate = (dateString) => new Date(dateString).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const formatTime = (isoString) => new Date(isoString).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  if (loading) return <div className="h-screen bg-[#09090E] flex items-center justify-center text-indigo-500 font-bold animate-pulse text-xl tracking-widest">FINFLOW ENTERPRISE...</div>;

  return (
    <div className="flex h-screen bg-[#09090E] font-sans text-slate-200 overflow-hidden relative">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none"></div>

      {/* SIDEBAR */}
      <aside className="w-64 bg-[#0D0D14]/80 backdrop-blur-xl border-r border-white/5 flex flex-col justify-between hidden md:flex z-20">
        <div>
          <div className="h-20 flex items-center px-6 border-b border-white/5 relative" ref={workspaceMenuRef}>
            <div className="flex items-center gap-3 cursor-pointer w-full group" onClick={() => setIsWorkspaceOpen(!isWorkspaceOpen)}>
              <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/25 group-hover:scale-105 transition-transform duration-300 shrink-0">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5 text-white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12V7H5a2 2 0 010-4h14v4" /><path d="M3 15v4a2 2 0 002 2h14v-4" /><path d="M12 12v.01" />
                </svg>
              </div>
              <div className="flex flex-col leading-tight flex-1">
                <span className="text-lg font-black tracking-tight text-white">Fin<span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Flow</span><span className="text-indigo-500">.</span></span>
                <div className="flex items-center justify-between text-slate-500 group-hover:text-indigo-400 transition-colors mt-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] truncate w-[90px]">{activeWorkspace}</span>
                  <svg className={`w-3 h-3 transition-transform ${isWorkspaceOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                </div>
              </div>
            </div>

            {isWorkspaceOpen && (
              <div className="absolute top-16 left-4 w-56 bg-[#12121A] border border-white/10 rounded-xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95">
                  <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-3 py-2">Select Workspace</div>
                  <button onClick={() => handleWorkspaceSwitch('Enterprise Ledger')} className={`w-full text-left text-xs font-bold p-3 rounded-lg flex items-center gap-2 transition-colors ${activeWorkspace === 'Enterprise Ledger' ? 'bg-indigo-500/10 text-indigo-400' : 'text-slate-300 hover:bg-white/5'}`}>🏢 Enterprise Ledger</button>
                  <button onClick={() => handleWorkspaceSwitch('Personal Finance')} className={`w-full text-left text-xs font-bold p-3 rounded-lg flex items-center gap-2 transition-colors ${activeWorkspace === 'Personal Finance' ? 'bg-indigo-500/10 text-indigo-400' : 'text-slate-300 hover:bg-white/5'}`}>🏠 Personal Finance</button>
                  <div className="h-px bg-white/5 my-1" />
                  <button className="w-full text-left text-xs font-bold text-slate-400 hover:text-white hover:bg-white/5 p-3 rounded-lg transition-colors">+ Create New Entity</button>
              </div>
            )}
          </div>

          <nav className="p-4 space-y-1">
            <NavItem text="Dashboard" active={activeTab === 'Dashboard'} onClick={() => setActiveTab('Dashboard')} />
            <NavItem text="Ledger" active={activeTab === 'Ledger'} onClick={() => setActiveTab('Ledger')} />
            <NavItem text="Analytics" active={activeTab === 'Analytics'} onClick={() => setActiveTab('Analytics')} />
            <NavItem text="Subscriptions" active={activeTab === 'Subscriptions'} onClick={() => setActiveTab('Subscriptions')} />
            <NavItem text="Taxes" active={activeTab === 'Taxes'} onClick={() => setActiveTab('Taxes')} />
            
            <div className="pt-4 pb-2">
                <div className="px-6 text-[9px] font-bold text-slate-600 uppercase tracking-[0.2em] mb-2">Enterprise</div>
                <NavItem text="Security" active={activeTab === 'Security'} onClick={() => setActiveTab('Security')} />
            </div>

            <div onClick={() => setIsInvoiceModalOpen(true)} className="px-6 py-3 rounded-xl cursor-pointer transition-all text-slate-500 hover:bg-white/5 mt-2 border border-indigo-500/20 bg-indigo-500/5 group shadow-[0_0_15px_rgba(99,102,241,0.05)]">
              <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 group-hover:text-indigo-300 transition-colors">Quick Invoice ↗</span>
            </div>
          </nav>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-full overflow-hidden relative z-10 p-8 pt-4">
        {/* HEADER */}
        <header className="flex justify-between items-center mb-8 bg-[#0D0D14]/40 p-4 rounded-2xl border border-white/5 z-40 shadow-sm">
          <div className="flex gap-8 text-sm font-medium text-slate-400 items-center">
            <span onClick={() => setActiveTab(activeTab === 'Reports' || activeTab === 'Security' ? 'Dashboard' : activeTab)} className={`cursor-pointer font-bold uppercase tracking-widest text-[11px] ${activeTab !== 'Reports' && activeTab !== 'Security' ? 'text-white border-b-2 border-indigo-500 pb-1' : 'hover:text-white'}`}>{activeTab !== 'Reports' && activeTab !== 'Security' ? activeTab : 'Dashboard'}</span>
            <span onClick={() => setActiveTab('Reports')} className={`cursor-pointer uppercase font-bold text-[11px] tracking-widest transition-colors ${activeTab === 'Reports' ? 'text-white border-b-2 border-indigo-500 pb-1' : 'hover:text-white'}`}>Reports</span>
            <span className="ml-4 text-emerald-400 font-black tracking-widest text-[10px] uppercase bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 shadow-inner">
              Welcome back, {userData.name}!
            </span>
          </div>
          
          <div className="flex items-center gap-6">
            <button onClick={() => alert('Support team contacted! We have received your error logs and will email you shortly.')} className="relative p-2 text-slate-400 hover:text-white transition-colors rounded-full hover:bg-white/5" title="Help & Support">
               <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </button>

            {/* NOTIFICATION CENTER */}
            <div className="relative" ref={notifMenuRef}>
              <button onClick={() => setIsNotifOpen(!isNotifOpen)} className="relative p-2 text-slate-400 hover:text-white transition-colors rounded-full hover:bg-white/5">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                {dynamicNotifications.length > 0 && (
                  <span className="absolute top-1.5 right-2 w-2 h-2 bg-rose-500 rounded-full border border-[#0D0D14]"></span>
                )}
              </button>

              {isNotifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-[#12121A] border border-white/10 rounded-2xl shadow-2xl p-4 z-50 animate-in fade-in zoom-in-95">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xs font-black text-white uppercase tracking-widest">Notifications</h3>
                    <span className="text-[9px] font-bold text-slate-500 uppercase">Mark read</span>
                  </div>
                  <div className="space-y-3">
                    {dynamicNotifications.map((notif, idx) => (
                      <div key={idx} className="flex gap-3 items-start p-3 bg-white/[0.02] rounded-xl border border-white/5">
                        <span className="text-lg">{notif.icon}</span>
                        <div>
                          <p className="text-xs font-bold text-white mb-0.5">{notif.title}</p>
                          <p className="text-[10px] text-slate-400 leading-relaxed">{notif.text}</p>
                        </div>
                      </div>
                    ))}
                    {dynamicNotifications.length === 0 && (
                      <p className="text-center text-xs text-slate-500 py-4">No new alerts.</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* USER DROPDOWN */}
            <div ref={userMenuRef} className="relative items-center gap-3 border-l pl-6 border-white/10 flex">
                <button onClick={() => setIsUserMenuOpen(!isUserMenuOpen)} className="flex items-center gap-3 cursor-pointer group">
                    <div className="w-8 h-8 rounded-full bg-slate-700 border border-white/20 overflow-hidden group-hover:border-indigo-400 transition-colors shrink-0">
                        <img src={userData.avatar} alt="User Profile" className="w-full h-full object-cover" />
                    </div>
                    <span className="text-sm font-semibold text-white uppercase tracking-tighter group-hover:text-indigo-400 transition-colors">{userData.name}</span>
                    <svg className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${isUserMenuOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 top-full mt-4 w-48 bg-[#0D0D14] border border-white/10 rounded-xl shadow-2xl p-2 z-50 animate-in fade-in duration-100">
                      <button onClick={openSettingsModal} className="w-full text-left text-sm text-slate-300 hover:text-white hover:bg-white/5 p-3 rounded-lg flex items-center gap-2.5 transition-colors">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                        Account Settings
                      </button>
                      <div className="h-px bg-white/5 my-1" />
                      <button onClick={handleSignOut} className="w-full text-left text-sm text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 p-3 rounded-lg flex items-center gap-2.5 transition-colors">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                        Sign Out
                      </button>
                  </div>
                )}
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-auto pr-2 custom-scrollbar">
          
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'Dashboard' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
                <KPICard title="Total Revenue" amount={formatCurrency(rawRevenue)} badge="In" badgeColor="bg-emerald-500/10 text-emerald-500" />
                <KPICard title="Total Expenses" amount={formatCurrency(rawExpenses)} badge="Out" badgeColor="bg-rose-500/10 text-rose-500" />
                <KPICard title="Net Profit" amount={formatCurrency(rawProfit)} badge="Net" badgeColor="bg-emerald-500/10 text-emerald-500" />
                <div className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] border border-indigo-500/30 rounded-2xl p-5 shadow-xl relative overflow-hidden">
                  <h3 className="text-[10px] text-indigo-300 font-bold uppercase tracking-widest mb-1 opacity-70">Estimated Tax Liability</h3>
                  <div className="text-3xl font-black text-white">{formatCurrency(actualTaxLiability)}</div>
                  <p className="text-[10px] text-indigo-400/80 mt-2 font-bold uppercase">Dynamic Framework</p>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <ActionButton icon="💸" title="Add Revenue" desc="Log Income" onClick={() => openModal('up')} />
                <ActionButton icon="📉" title="Log Expense" desc="Record Costs" onClick={() => openModal('down')} />
                <ActionButton icon="🧾" title="Upload Statement" desc="AI Auto-Sync" onClick={() => setIsStatementModalOpen(true)} />
                <ActionButton icon="📁" title="Tax Export" desc="Get PDF Bundle" onClick={exportTaxDocument} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                <div className="bg-gradient-to-b from-[#12121A] to-[#0D0D14] border border-white/5 rounded-3xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-indigo-500"></div>
                    <div className="flex flex-col h-full">
                      <div className="flex items-center justify-between mb-6">
                          <div className="flex items-center gap-2">
                            <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                            <h3 className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">FinFlow AI Insight</h3>
                          </div>
                      </div>
                      
                      {/* Styled AI Text Box with Generate Button */}
                      <div className="mb-6 flex-1 flex flex-col">
                          <div className="bg-indigo-500/5 border border-indigo-500/10 rounded-2xl p-4 relative flex-1">
                              <div className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-indigo-400 rounded-full animate-ping opacity-70"></div>
                              <div className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-indigo-500 rounded-full border-2 border-[#0D0D14]"></div>
                              <p className="text-sm text-slate-300 leading-relaxed font-medium">{aiInsightText}</p>
                          </div>
                          <button onClick={fetchSmartInsight} className="mt-3 text-[10px] font-bold text-indigo-400 hover:text-indigo-300 uppercase tracking-widest text-right transition-colors flex items-center justify-end gap-1">
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                              Generate Live Insight
                          </button>
                      </div>
                    </div>
                </div>

                <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 shadow-xl">
                  <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6">Income vs Expenses (Last 6 Months)</h3>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={{backgroundColor: '#0D0D14', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px'}} formatter={(value) => formatCurrency(value)} />
                        <Area type="monotone" dataKey="income" stroke="#10b981" fill="#10b981" fillOpacity={0.1} strokeWidth={3} />
                        <Area type="monotone" dataKey="expense" stroke="#f43f5e" fill="transparent" strokeWidth={2} strokeDasharray="5 5" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 relative flex flex-col">
                    <div className="flex justify-between mb-4">
                      <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Accounts Receivable</h3>
                      <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-amber-500/10 text-amber-500">Pending</span>
                    </div>
                    <p className="text-2xl font-black text-white mb-1">{formatCurrency(totalPendingRevenue)}</p>
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-4">Total Money Owed To You</p>
                    
                    <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-2">
                        {pendingInvoices.length > 0 ? pendingInvoices.map((inv, idx) => (
                            <div key={idx} className="flex justify-between items-center p-3 bg-[#12121A] rounded-xl border border-white/5">
                                <div>
                                    <p className="text-xs font-bold text-white truncate max-w-[100px]">{inv.client}</p>
                                    <p className="text-[9px] text-slate-500 uppercase tracking-widest mt-0.5">{formatDate(inv.date)}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm font-black text-amber-400">{formatCurrency(inv.baseAmount || inv.amount)}</p>
                                    <button onClick={() => handleMarkAsPaid(inv._id, inv.client)} className="text-[9px] font-bold text-indigo-400 hover:text-indigo-300 uppercase tracking-widest mt-1 cursor-pointer">Mark Paid ✓</button>
                                </div>
                            </div>
                        )) : (
                            <div className="h-full flex items-center justify-center text-slate-600 text-xs font-bold uppercase tracking-widest border-2 border-dashed border-white/5 rounded-xl p-4 text-center">
                                All invoices paid. No pending receivables.
                            </div>
                        )}
                    </div>
                </div>
              </div>

              <div className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden shadow-2xl mb-12">
                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
                  <h3 className="font-bold text-white tracking-tight uppercase text-xs tracking-[0.2em]">Recent Activity</h3>
                  <button onClick={() => setActiveTab('Ledger')} className="text-indigo-400 hover:text-indigo-300 text-xs font-bold uppercase tracking-widest transition-colors">View Full Ledger →</button>
                </div>
                <div className="overflow-x-auto min-h-[300px]">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[10px] uppercase tracking-[0.2em] text-slate-500 font-bold border-b border-white/5 bg-black/20">
                        <th className="p-5">Date</th><th className="p-5">Description</th><th className="p-5">Amount</th><th className="p-5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm">
                      {transactions.slice(0, 4).map((t, idx) => (
                        <tr key={t._id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                          <td className="p-5 text-slate-400 text-xs whitespace-nowrap">{formatDate(t.date)}</td>
                          <td className="p-5"><div className="text-white font-bold">{t.description}</div><div className="text-[9px] text-slate-500 font-black uppercase tracking-widest mt-0.5">{t.client}</div></td>
                          <td className={`p-5 font-black ${t.type === 'up' ? 'text-emerald-400' : 'text-rose-400'}`}>{t.type === 'up' ? '↑' : '↓'} {formatCurrency(t.baseAmount || t.amount)}</td>
                          <td className="p-5">
                            {t.status === 'Pending' ? (
                                <button onClick={() => handleMarkAsPaid(t._id, t.client)} className="px-2 py-1 rounded-md bg-amber-500/10 text-amber-500 text-[9px] font-bold uppercase border border-amber-500/20 hover:bg-amber-500/20 transition-all cursor-pointer shadow-[0_0_10px_rgba(245,158,11,0.2)] hover:shadow-[0_0_15px_rgba(245,158,11,0.4)]" title="Click to mark as Paid">
                                  Pending ↻
                                </button>
                            ) : (
                                <span className="px-2 py-1 rounded-md bg-emerald-500/10 text-emerald-500 text-[9px] font-bold uppercase border border-emerald-500/20">Paid ✓</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {transactions.length === 0 && <div className="text-center p-10 text-slate-500 mt-10">No transactions logged yet. Add revenue or log an expense!</div>}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: FULL LEDGER */}
          {activeTab === 'Ledger' && (
            <div className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden shadow-2xl h-full flex flex-col animate-in fade-in">
              <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
                <h3 className="font-bold text-white tracking-tight uppercase text-xs tracking-[0.2em]">{activeWorkspace}</h3>
                <div className="flex gap-3">
                  {/* FIX: Added a "Delete All" button next to Export CSV */}
                  <button onClick={handleDeleteAll} className="px-4 py-2.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs font-bold hover:bg-rose-500/20 transition-all hidden md:block">🗑️ Delete All</button>
                  <button onClick={exportToCSV} className="px-4 py-2.5 bg-slate-800 border border-white/10 rounded-xl text-slate-300 text-xs font-bold hover:bg-slate-700 transition-all hidden md:block">📥 Export CSV</button>
                  <button onClick={() => openModal('up')} className="px-5 py-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs font-bold hover:bg-emerald-500/20 transition-all shadow-[0_0_10px_rgba(16,185,129,0.2)] hover:shadow-[0_0_15px_rgba(16,185,129,0.4)]">Add Revenue</button>
                  <button onClick={() => openModal('down')} className="px-5 py-2.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs font-bold hover:bg-rose-500/20 transition-all shadow-[0_0_10px_rgba(244,63,94,0.2)] hover:shadow-[0_0_15px_rgba(244,63,94,0.4)]">Log Expense</button>
                </div>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-[0.2em] text-slate-500 font-bold border-b border-white/5 bg-black/20">
                      <th className="p-5">Date ↓</th><th className="p-5">Entity</th><th className="p-5">Category</th><th className="p-5">Original</th><th className="p-5">INR Base</th><th className="p-5 text-center">Status</th><th className="p-5 text-center">Doc</th><th className="p-5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm">
                    {transactions.map((t, idx) => (
                      <tr key={t._id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                        <td className="p-5 text-slate-400 text-xs whitespace-nowrap">{formatDate(t.date)}</td>
                        <td className="p-5"><div className="text-white font-bold">{t.description}</div><div className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-1">{t.client}</div></td>
                        <td className="p-5"><span className="px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-[10px] font-bold uppercase tracking-wider border border-indigo-500/20">{t.category || 'General'}</span></td>
                        <td className="p-5"><div className="text-slate-100 font-bold">{formatOriginal(t.amount, t.currency)}</div><div className="text-[9px] text-slate-500 font-black uppercase tracking-widest">{t.currency}</div></td>
                        <td className={`p-5 font-black ${t.type === 'up' ? 'text-emerald-400' : 'text-rose-400'}`}>{t.type === 'up' ? '↑' : '↓'} {formatCurrency(t.baseAmount || t.amount)}</td>
                        <td className="p-5 text-center">
                            {t.status === 'Pending' ? (
                                <button onClick={() => handleMarkAsPaid(t._id, t.client)} className="px-2 py-1 rounded-md bg-amber-500/10 text-amber-500 text-[9px] font-bold uppercase border border-amber-500/20 hover:bg-amber-500/20 transition-all cursor-pointer shadow-[0_0_10px_rgba(245,158,11,0.2)] hover:shadow-[0_0_15px_rgba(245,158,11,0.4)]" title="Click to mark as Paid">
                                  Pending ↻
                                </button>
                            ) : (
                                <span className="px-2 py-1 rounded-md bg-emerald-500/10 text-emerald-500 text-[9px] font-bold uppercase border border-emerald-500/20">Paid ✓</span>
                            )}
                        </td>
                        <td className="p-5 text-center"><button className="text-slate-500 hover:text-indigo-400" title="View Receipt">📄</button></td>
                        <td className="p-5 text-center"><button onClick={() => handleDelete(t._id)} className="text-slate-600 hover:text-rose-500 transition-colors"><svg className="w-4 h-4 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {transactions.length === 0 && <div className="text-center p-10 text-slate-500 mt-10">No transactions in Ledger.</div>}
              </div>
            </div>
          )}

          {/* TAB 3: ANALYTICS */}
          {activeTab === 'Analytics' && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-500 pb-10">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-indigo-500/20 rounded-xl flex items-center justify-center border border-indigo-400/20 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
                    <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                </div>
                <div>
                  <h2 className="text-xl font-black text-white uppercase tracking-widest">Deep Analytics Engine</h2>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">CFO-Level Insights & Projections</p>
                </div>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-8 shadow-xl flex flex-col h-[400px]">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Spending Matrix</h3>
                    <span className="px-3 py-1 bg-white/5 rounded-lg text-[10px] font-bold text-slate-300">All Time</span>
                  </div>
                  <div className="w-full flex-1 relative">
                    {expenseByCategory.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={expenseByCategory} cx="50%" cy="50%" innerRadius={70} outerRadius={100} paddingAngle={5} dataKey="value" stroke="none">
                            {expenseByCategory.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={{backgroundColor: '#0D0D14', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px'}} formatter={(value) => formatCurrency(value)}/>
                          <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold', color: '#94a3b8', paddingTop: '20px' }}/>
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (<div className="h-full flex items-center justify-center text-slate-600 text-xs font-bold uppercase tracking-widest">No Expense Data</div>)}
                  </div>
                </div>

                <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-8 shadow-xl flex flex-col h-[400px]">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Top Revenue Generators</h3>
                    <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-lg text-[10px] font-bold uppercase tracking-widest border border-emerald-500/20">Leaderboard</span>
                  </div>
                  <div className="flex-1 flex flex-col gap-3 overflow-y-auto pr-2 custom-scrollbar">
                    {topClients.length > 0 ? topClients.map((client, idx) => (
                      <div key={idx} className="flex items-center justify-between p-4 bg-[#12121A] rounded-2xl border border-white/5 hover:border-indigo-500/30 transition-colors group">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-sm ${idx === 0 ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white' : 'bg-white/5 text-slate-400'}`}>#{idx + 1}</div>
                          <div>
                            <p className="text-sm font-black text-white uppercase tracking-wider group-hover:text-indigo-400">{client.name}</p>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">Client Entity</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-emerald-400 font-black text-lg">{formatCurrency(client.value)}</p>
                        </div>
                      </div>
                    )) : (<div className="h-full flex items-center justify-center text-slate-600 text-xs font-bold uppercase tracking-widest">No Revenue Data</div>)}
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-[#12121A] to-[#0D0D14] border border-white/5 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-[80px] pointer-events-none"></div>
                  <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 relative z-10">AI Revenue Trajectory</h3>
                  <div className="h-72 w-full relative z-10">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <XAxis dataKey="name" stroke="rgba(255,255,255,0.1)" tick={{fill: '#64748b', fontSize: 11, fontWeight: 'bold'}} dy={10} />
                        <Tooltip contentStyle={{backgroundColor: '#0D0D14', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '12px'}}/>
                        <Area type="monotone" dataKey="income" name="Historical" stroke="#10b981" fill="#10b981" fillOpacity={0.1} strokeWidth={3} />
                        <Area type="monotone" dataKey="expense" name="Projected" stroke="#8B5CF6" fill="transparent" strokeWidth={3} strokeDasharray="6 6" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
              </div>
            </div>
          )}

          {/* TAB 4: SUBSCRIPTIONS */}
          {activeTab === 'Subscriptions' && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-500 pb-10">
              <div className="flex justify-between items-end mb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-500/20 rounded-xl flex items-center justify-center border border-indigo-400/20 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
                        <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                    </div>
                    <div>
                      <h2 className="text-xl font-black text-white uppercase tracking-widest">Recurring Subscriptions</h2>
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Automated License Tracker</p>
                    </div>
                  </div>
                  
                  <div className="flex gap-3">
                      <button onClick={simulateCronJobs} className="px-5 py-2.5 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 text-rose-400 rounded-xl text-xs font-bold uppercase tracking-widest transition-all active:scale-95 shadow-[0_0_10px_rgba(244,63,94,0.2)] hover:shadow-[0_0_15px_rgba(244,63,94,0.4)]">
                          ⚡ Force Run Billing Cycle
                      </button>
                      <button onClick={() => setIsAddSubModalOpen(true)} className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all shadow-[0_0_10px_rgba(99,102,241,0.3)] hover:shadow-[0_0_15px_rgba(99,102,241,0.5)] active:scale-95">
                          + Add License
                      </button>
                  </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <KPICard title="Total Monthly Run Rate" amount={formatCurrency(totalMonthlySubCost)} badge="MRR" badgeColor="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20" />
                  <KPICard title="Total Annual Projection" amount={formatCurrency(annualSubCost)} badge="ARR" badgeColor="bg-slate-500/10 text-slate-400 border border-slate-500/20" />
                  <KPICard title="Identified Waste (Idle)" amount={formatCurrency(idleCost)} badge="Action Reqd" badgeColor={idleCost > 0 ? "bg-rose-500/10 text-rose-400 border border-rose-500/20 animate-pulse" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"} />
              </div>

              {idleCost > 0 && (
                  <div className="w-full bg-rose-500/10 border border-rose-500/20 rounded-2xl p-5 flex items-center gap-4 animate-in fade-in slide-in-from-top-4 shadow-[0_0_15px_rgba(244,63,94,0.1)]">
                      <div className="w-10 h-10 bg-rose-500/20 rounded-full flex items-center justify-center shrink-0 text-lg">⚠️</div>
                      <div>
                          <p className="text-rose-400 font-bold text-sm uppercase tracking-widest">Idle Licenses Detected</p>
                          <p className="text-rose-300/70 text-xs mt-1">You are currently bleeding <span className="font-bold text-rose-300">{formatCurrency(idleCost)}/month</span> on idle software subscriptions. Cancel them to extend your runway.</p>
                      </div>
                  </div>
              )}

              <div className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-[0.2em] text-slate-500 font-bold border-b border-white/5 bg-black/20">
                      <th className="p-5">Software / Service</th><th className="p-5">Monthly Cost</th><th className="p-5">Usage Index</th><th className="p-5 text-center">Status</th><th className="p-5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm">
                    {subscriptions.map((sub) => (
                      <tr key={sub._id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                        <td className="p-5 font-bold text-white">{sub.service}</td>
                        <td className="p-5 font-black text-slate-200">{formatCurrency(sub.amount)}</td>
                        <td className="p-5"><span className="text-xs font-bold text-slate-400">{sub.usage}</span></td>
                        <td className="p-5 text-center">
                          <span className={`px-3 py-1 rounded-md text-[9px] font-bold uppercase tracking-widest border ${sub.status === 'Active' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20'}`}>{sub.status}</span>
                        </td>
                        <td className="p-5 text-center">
                            <button onClick={() => handleDeleteSubscription(sub._id)} className="text-[10px] font-bold text-slate-500 hover:text-rose-400 transition-colors uppercase tracking-widest border border-white/10 px-3 py-1.5 rounded-lg hover:border-rose-400/50 hover:bg-rose-500/5">Cancel Sub</button>
                        </td>
                      </tr>
                    ))}
                    {subscriptions.length === 0 && (
                        <tr><td colSpan="5" className="text-center p-10 text-slate-500 font-bold uppercase tracking-widest text-xs">No active subscriptions tracked.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: TAXES */}
          {activeTab === 'Taxes' && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-500 pb-10">
                <div className="flex justify-between items-end mb-2">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-rose-500/20 rounded-xl flex items-center justify-center border border-rose-400/20 shadow-[0_0_15px_rgba(244,63,94,0.2)]">
                            <span className="text-xl">🏛️</span>
                        </div>
                        <div>
                          <h2 className="text-xl font-black text-white uppercase tracking-widest">Compliance Hub</h2>
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Automated Tax Projections & Write-offs</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <KPICard title="Taxable Income (YTD)" amount={formatCurrency(companyProfile.taxProfile === '44ADA' ? rawRevenue * 0.50 : rawProfit)} badge="Net" badgeColor="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" />
                    <KPICard title="Estimated Tax Liability" amount={formatCurrency(actualTaxLiability)} badge="Owed" badgeColor="bg-rose-500/10 text-rose-400 border border-rose-500/20" />
                    <KPICard title="Potential Deductions" amount={formatCurrency(potentialDeductions)} badge="Scanned" badgeColor="bg-amber-500/10 text-amber-400 border border-amber-500/20" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                   <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-8 shadow-xl flex flex-col h-[350px] relative overflow-hidden">
                       <div className="absolute top-0 right-0 w-40 h-40 bg-rose-500/10 rounded-full blur-[60px] pointer-events-none"></div>
                       <div className="flex justify-between items-center mb-8">
                           <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Live Tax Bracket</h3>
                           <span className="px-3 py-1 bg-white/5 rounded-lg text-[10px] font-bold text-slate-300 border border-white/10 shadow-inner">
                               {companyProfile.taxProfile === '44ADA' ? 'Sec 44ADA' : companyProfile.taxProfile || 'Individual'}
                           </span>
                       </div>
                       
                       <div className="flex-1 flex flex-col justify-center gap-6 relative z-10">
                           <div className="flex justify-between items-end">
                               <div>
                                   <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Current Slab</p>
                                   <p className="text-4xl font-black text-white">{currentSlab}</p>
                               </div>
                               <div className="text-right">
                                   <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">{nextSlabLimit ? 'Next Slab threshold' : 'Maximum Rate'}</p>
                                   <p className="text-lg font-black text-rose-400">{nextSlabLimit ? formatCurrency(nextSlabLimit) : 'MAX TIER'}</p>
                               </div>
                           </div>

                           <div className="w-full bg-black/40 h-4 rounded-full border border-white/10 overflow-hidden relative">
                               <div className="h-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500 rounded-full transition-all duration-1000 ease-out relative shadow-[0_0_10px_rgba(244,63,94,0.5)]" style={{ width: `${bracketProgress}%` }}>
                                   <div className="absolute right-0 top-0 w-2 h-full bg-white/50 blur-[1px]"></div>
                               </div>
                           </div>
                           
                           {nextSlabLimit && (
                             <p className="text-xs text-slate-400 font-medium">You are <span className="font-bold text-white">{formatCurrency(nextSlabLimit - (companyProfile.taxProfile === '44ADA' ? rawRevenue * 0.50 : rawProfit))}</span> away from hitting the higher tax bracket. Consider logging more deductible expenses.</p>
                           )}
                       </div>
                   </div>

                   <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-8 shadow-xl flex flex-col h-[350px]">
                       <div className="flex justify-between items-center mb-6">
                           <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">AI Deductions Scanner</h3>
                           <button className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest hover:text-indigo-300">Run Scan ↻</button>
                       </div>
                       <p className="text-xs text-slate-500 mb-4 leading-relaxed">FinFlow automatically scans your ledger for categories eligible for Section 37(1) business write-offs.</p>
                       <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-3">
                           {transactions.filter(t => t.type === 'down' && ['Operations', 'Marketing', 'IT/R&D'].includes(t.category)).map((t, idx) => (
                               <div key={idx} className="flex justify-between items-center p-3 bg-[#12121A] rounded-xl border border-white/5">
                                   <div className="flex items-center gap-3">
                                       <div className="w-8 h-8 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-500 text-sm font-black border border-amber-500/20">✓</div>
                                       <div>
                                           <p className="text-xs font-bold text-white">{t.description}</p>
                                           <p className="text-[9px] text-slate-500 uppercase tracking-widest mt-0.5">{t.category}</p>
                                       </div>
                                   </div>
                                   <span className="text-sm font-black text-white">{formatCurrency(t.baseAmount || t.amount)}</span>
                               </div>
                           ))}
                           {transactions.filter(t => t.type === 'down' && ['Operations', 'Marketing', 'IT/R&D'].includes(t.category)).length === 0 && (
                               <div className="h-full flex items-center justify-center text-slate-600 text-xs font-bold uppercase tracking-widest border-2 border-dashed border-white/5 rounded-xl">No Deductible Expenses Found</div>
                           )}
                       </div>
                   </div>
                </div>

                <div className="bg-indigo-600/10 border border-indigo-500/20 rounded-2xl p-5 flex items-center justify-between mt-2 shadow-[0_0_15px_rgba(99,102,241,0.1)]">
                    <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-indigo-500/20 rounded-full flex items-center justify-center shrink-0 text-xl border border-indigo-500/30">📅</div>
                        <div>
                            <p className="text-indigo-300 font-bold text-sm uppercase tracking-widest">Upcoming Deadline: Advance Tax (Q1)</p>
                            <p className="text-indigo-300/70 text-xs mt-1"><span className="text-white font-bold">{formatCurrency(advanceTaxDue)}</span> (15% of your estimated tax liability) is due by June 15th, 2025.</p>
                        </div>
                    </div>
                    <button onClick={() => window.open('https://eportal.incometax.gov.in/iec/foservices/#/login', '_blank')} className="px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-[#0A0A0F] font-black uppercase tracking-widest rounded-lg transition-all shadow-[0_0_10px_rgba(99,102,241,0.4)] active:scale-95 flex gap-2">
                        Pay via Portal ↗
                    </button>
                </div>
            </div>
          )}

          {/* TAB 6: REPORTS */}
          {activeTab === 'Reports' && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-500 pb-10">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-indigo-500/20 rounded-xl flex items-center justify-center border border-indigo-400/20 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
                    <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                </div>
                <div>
                  <h2 className="text-xl font-black text-white uppercase tracking-widest">Data & Reports</h2>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Export Your Financial Records</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gradient-to-br from-[#12121A] to-[#0D0D14] border border-white/5 rounded-3xl p-8 shadow-xl">
                  <div className="w-12 h-12 bg-emerald-500/20 rounded-2xl flex items-center justify-center mb-6 border border-emerald-500/30 text-2xl shadow-[0_0_15px_rgba(16,185,129,0.2)]">📊</div>
                  <h3 className="text-lg font-black text-white mb-2">Full Ledger Export (CSV)</h3>
                  <p className="text-sm text-slate-400 mb-8">Download a complete, unedited record of all your transactions formatted perfectly for Excel or Google Sheets.</p>
                  <button onClick={exportToCSV} className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-[#0A0A0F] font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)] active:scale-95">Download CSV Ledger</button>
                </div>

                <div className="bg-gradient-to-br from-[#12121A] to-[#0D0D14] border border-white/5 rounded-3xl p-8 shadow-xl">
                  <div className="w-12 h-12 bg-rose-500/20 rounded-2xl flex items-center justify-center mb-6 border border-rose-500/30 text-2xl shadow-[0_0_15px_rgba(244,63,94,0.2)]">🏛️</div>
                  <h3 className="text-lg font-black text-white mb-2">Tax Compliance Bundle (PDF)</h3>
                  <p className="text-sm text-slate-400 mb-8">Generate a structured PDF containing your year-to-date summaries, tax bracket calculations, and deduction proofs.</p>
                  <button onClick={exportTaxDocument} className="w-full py-4 bg-rose-500 hover:bg-rose-400 text-[#0A0A0F] font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-[0_0_15px_rgba(244,63,94,0.3)] active:scale-95">Generate Tax Document</button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: SECURITY AUDIT TRAIL */}
          {activeTab === 'Security' && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-500 pb-10 h-full">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-slate-800 rounded-xl flex items-center justify-center border border-white/10 shadow-[0_0_15px_rgba(255,255,255,0.05)]">
                    <span className="text-xl">🛡️</span>
                </div>
                <div>
                  <h2 className="text-xl font-black text-white uppercase tracking-widest">Security Audit Trail</h2>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Immutable Log of Platform Activity</p>
                </div>
              </div>

              <div className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden shadow-2xl flex-1 flex flex-col">
                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
                    <div className="flex gap-4 items-center">
                        <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_10px_#10b981]"></div>
                        <h3 className="font-bold text-slate-300 uppercase text-xs tracking-widest">Live Monitoring Active</h3>
                    </div>
                    <span className="text-xs font-bold text-slate-500 bg-black/20 px-3 py-1 rounded-md border border-white/5">{auditLogs.length} Events Logged</span>
                </div>
                <div className="overflow-x-auto flex-1 h-full">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[10px] uppercase tracking-[0.2em] text-slate-500 font-bold border-b border-white/5 bg-black/40">
                        <th className="p-5">Timestamp</th>
                        <th className="p-5">Action Performed</th>
                        <th className="p-5">User ID</th>
                        <th className="p-5">Simulated IP</th>
                        <th className="p-5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                          <td className="p-5">
                              <div className="text-white font-bold text-xs">{formatDate(log.timestamp)}</div>
                              <div className="text-[9px] text-slate-500 font-black uppercase tracking-widest mt-1">{formatTime(log.timestamp)}</div>
                          </td>
                          <td className="p-5 text-slate-300 font-medium text-xs">{log.action}</td>
                          <td className="p-5 text-xs font-bold text-indigo-400">{log.user}</td>
                          <td className="p-5 text-xs text-slate-500 font-mono bg-black/20 px-2 rounded border border-white/5">{log.ip}</td>
                          <td className="p-5 text-center">
                              <span className={`px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-widest border ${
                                  log.severity === 'warning' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' 
                                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              }`}>
                                  {log.severity === 'warning' ? 'Alert' : 'Secure'}
                              </span>
                          </td>
                        </tr>
                      ))}
                      {auditLogs.length === 0 && (
                          <tr><td colSpan="5" className="text-center p-10 text-slate-500 font-bold uppercase tracking-widest text-xs">No activity logged yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>
      </main> 

      {/* --- ALL MODALS --- */}
      
      {/* 1. SETTINGS MODAL */}
      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto">
          <form onSubmit={saveProfileSettings} className="w-full max-w-2xl bg-[#0A0A0F] border border-white/5 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden animate-in zoom-in-95 duration-300 relative my-8">
            <div className="h-1.5 w-full bg-gradient-to-r from-purple-500 via-indigo-500 to-emerald-500"></div>
            <div className="p-10">
                <div className="flex justify-between items-center mb-8">
                  <div>
                    <h2 className="text-2xl font-black text-white tracking-tighter uppercase">Account Settings</h2>
                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-1">Configure your Workspace Identity & Billing</p>
                  </div>
                  <button type="button" onClick={() => setIsSettingsModalOpen(false)} className="text-2xl text-slate-500 hover:text-white transition-all">×</button>
                </div>
                
                <div className="space-y-8">
                  {/* Profile Section */}
                  <div>
                      <h3 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-4 border-b border-white/5 pb-2">User Identity</h3>
                      <div className="flex items-center gap-6 p-6 bg-[#13131A] border border-white/5 rounded-2xl mb-4">
                        <div className="w-20 h-20 rounded-full bg-black/50 border-2 border-dashed border-white/10 overflow-hidden shrink-0 relative flex items-center justify-center group">
                            <img src={tempProfileImage} alt="Preview" className="w-full h-full object-cover transition-opacity duration-300 group-hover:opacity-40" />
                            <input type="file" accept="image/*" onChange={handleImageChange} className="absolute inset-0 opacity-0 cursor-pointer" title="Change Avatar" />
                        </div>
                        <div className="flex flex-col gap-2">
                            <p className="text-sm font-bold text-white uppercase tracking-wider">Avatar Sync</p>
                            <div className="relative inline-block mt-1">
                                <button type="button" className="px-4 py-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400 text-xs font-bold pointer-events-none">Upload New</button>
                                <input type="file" accept="image/*" onChange={handleImageChange} className="absolute inset-0 opacity-0 cursor-pointer" title="Change Avatar" />
                            </div>
                        </div>
                      </div>
                      <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Display Name</label>
                          <input type="text" value={tempProfileName} onChange={(e) => setTempProfileName(e.target.value)} required placeholder="JOHN DOE" className="w-full bg-[#13131A] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-all uppercase tracking-tight" />
                      </div>
                  </div>

                  {/* Company & Billing Section */}
                  <div>
                      <h3 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-4 border-b border-white/5 pb-2">Billing, Tax & Invoice Settings</h3>
                      <div className="space-y-2 mb-4">
                          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Tax Framework / Profession (2025 Rules)</label>
                          <select value={tempCompanyProfile.taxProfile || 'Individual'} onChange={(e) => setTempCompanyProfile({...tempCompanyProfile, taxProfile: e.target.value})} className="w-full bg-[#13131A] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all">
                              <option value="Individual">Individual (New Regime 2025)</option>
                              <option value="IndividualOld">Individual (Old Regime)</option>
                              <option value="Corporate">Corporate / Domestic Co. (Flat 25%)</option>
                              <option value="ForeignCorp">Corporate / Foreign Co. (Flat 40%)</option>
                              <option value="LLP">LLP / Partnership Firm (Flat 30%)</option>
                              <option value="Trust">NGO / Trust (Flat 30%)</option>
                              <option value="44ADA">Presumptive Taxation (Sec 44ADA - Professionals 50%)</option>
                              <option value="44AD">Presumptive Taxation (Sec 44AD - Business 8%)</option>
                          </select>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                          <div className="space-y-2">
                              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Company / Entity Name</label>
                              <input type="text" value={tempCompanyProfile.companyName} onChange={(e) => setTempCompanyProfile({...tempCompanyProfile, companyName: e.target.value})} className="w-full bg-[#13131A] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                          </div>
                          <div className="space-y-2">
                              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Subtitle / Tagline</label>
                              <input type="text" value={tempCompanyProfile.subtitle} onChange={(e) => setTempCompanyProfile({...tempCompanyProfile, subtitle: e.target.value})} className="w-full bg-[#13131A] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                          </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                          <div className="col-span-2 space-y-2">
                              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Registered Address</label>
                              <input type="text" value={tempCompanyProfile.address} onChange={(e) => setTempCompanyProfile({...tempCompanyProfile, address: e.target.value})} className="w-full bg-[#13131A] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                          </div>
                          <div className="space-y-2">
                              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">GST / Tax ID</label>
                              <input type="text" value={tempCompanyProfile.gst} onChange={(e) => setTempCompanyProfile({...tempCompanyProfile, gst: e.target.value})} className="w-full bg-[#13131A] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                          </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-2">
                              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Bank Name</label>
                              <input type="text" value={tempCompanyProfile.bankName} onChange={(e) => setTempCompanyProfile({...tempCompanyProfile, bankName: e.target.value})} className="w-full bg-[#13131A] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                          </div>
                          <div className="space-y-2">
                              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Account Number</label>
                              <input type="text" value={tempCompanyProfile.accountNo} onChange={(e) => setTempCompanyProfile({...tempCompanyProfile, accountNo: e.target.value})} className="w-full bg-[#13131A] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                          </div>
                          <div className="space-y-2">
                              <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">IFSC Code</label>
                              <input type="text" value={tempCompanyProfile.ifsc} onChange={(e) => setTempCompanyProfile({...tempCompanyProfile, ifsc: e.target.value})} className="w-full bg-[#13131A] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                          </div>
                      </div>
                  </div>
                </div>
                
                <div className="flex gap-4 mt-10 pt-6 border-t border-white/5">
                    <button type="button" onClick={() => setIsSettingsModalOpen(false)} className="flex-1 py-3.5 bg-transparent border border-white/10 text-slate-300 font-bold uppercase tracking-widest rounded-xl hover:bg-white/5 transition-all text-xs">Abort Changes</button>
                    <button type="submit" className="flex-1 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-[#0A0A0F] font-black uppercase tracking-widest rounded-xl transition-all text-xs shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:shadow-[0_0_25px_rgba(16,185,129,0.5)]">Save Configurations</button>
                </div>
            </div>
          </form>
        </div>
      )}

      {/* 2. TRANSACTION MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div className="w-full max-w-xl bg-[#0A0A0F] border border-white/5 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden animate-in zoom-in-95 duration-300 relative">
            <div className={`h-1.5 w-full ${modalType === 'up' ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
            <div className="p-8">
              
              {isScanning && (
                  <div className="absolute inset-0 bg-[#0A0A0F]/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center">
                      <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                      <p className="text-white font-black uppercase tracking-widest animate-pulse">Running OCR Engine...</p>
                  </div>
              )}

              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-black text-white tracking-tight uppercase">{modalType === 'up' ? 'Deposit Revenue' : 'Record Expenditure'}</h2>
                </div>
                <button onClick={closeModal} className="text-xl text-slate-500 hover:text-white transition-all">×</button>
              </div>

              <form onSubmit={handleSubmitTransaction} className="space-y-5">
                {modalType === 'down' && (
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Smart Receipt Scanner</label>
                        <div className="w-full border border-dashed border-rose-500/30 hover:border-rose-500/60 transition-colors rounded-xl p-4 flex justify-center items-center cursor-pointer bg-rose-500/5 relative overflow-hidden group">
                            <span className="text-xs text-rose-400 font-bold uppercase tracking-widest group-hover:scale-105 transition-transform">📸 Auto-fill from Image</span>
                            <input type="file" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-[100]" onChange={handleReceiptUpload} accept=".pdf,image/*" />
                        </div>
                    </div>
                )}

                {/* FIX: Added Date input field for manual uploads */}
                <div className="space-y-2 mb-4">
                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Transaction Date</label>
                    <input type="date" name="date" value={formData.date} onChange={handleInputChange} required className="w-full bg-[#181820] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Entity Name</label>
                        <input type="text" name="description" value={formData.description} onChange={handleInputChange} required className="w-full bg-[#181820] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Client/Vendor</label>
                        <input type="text" name="client" value={formData.client} onChange={handleInputChange} required className="w-full bg-[#181820] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Currency</label>
                        <select name="currency" value={formData.currency} onChange={handleInputChange} className="w-full bg-[#181820] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none transition-all">
                          {currencyOptions.map(c => <option key={c.code} value={c.code}>{c.symbol} {c.code}</option>)}
                        </select>
                    </div>
                    <div className="col-span-2 space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Amount</label>
                        <input type="number" name="amount" value={formData.amount} onChange={handleInputChange} required className="w-full bg-[#181820] border border-white/5 rounded-xl py-3 px-4 text-lg font-black text-white focus:outline-none focus:border-emerald-500/50 transition-all" />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Category</label>
                        <select name="category" value={formData.category} onChange={handleInputChange} className="w-full bg-[#181820] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none transition-all">
                            <option value="Operations">Operations</option><option value="Marketing">Marketing</option><option value="IT/R&D">IT/R&D</option>
                        </select>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Payment Status</label>
                        <select name="status" value={formData.status} onChange={handleInputChange} className="w-full bg-[#181820] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none transition-all">
                            <option value="Paid">Paid / Settled</option>
                            <option value="Pending">Pending / Invoice Sent</option>
                        </select>
                    </div>
                </div>

                <button type="submit" className={`w-full py-4 mt-4 rounded-xl font-black text-xs tracking-widest uppercase transition-all active:scale-[0.98] ${modalType === 'up' ? 'bg-emerald-500 hover:bg-emerald-400 text-[#0A0A0F] shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:shadow-[0_0_25px_rgba(16,185,129,0.5)]' : 'bg-rose-500 hover:bg-rose-400 text-[#0A0A0F] shadow-[0_0_15px_rgba(244,63,94,0.3)] hover:shadow-[0_0_25px_rgba(244,63,94,0.5)]'}`}>
                  Post to Ledger
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* NEW MODAL: STATEMENT BULK UPLOAD */}
      {isStatementModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div className="w-full max-w-xl bg-[#0A0A0F] border border-white/5 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden animate-in zoom-in-95 duration-300 relative">
            <div className="h-1.5 w-full bg-gradient-to-r from-blue-500 to-indigo-500"></div>
            <div className="p-8">
              
              {isStatementScanning && (
                  <div className="absolute inset-0 bg-[#0A0A0F]/90 backdrop-blur-sm z-[200] flex flex-col items-center justify-center">
                      <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                      <p className="text-white font-black uppercase tracking-widest animate-pulse text-center">Parsing Statement Data...<br/><span className="text-[10px] text-slate-500">Please wait while Gemini AI categorizes your transactions.</span></p>
                  </div>
              )}

              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-black text-white tracking-tight uppercase">Upload Statement</h2>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Bulk sync via Gemini Vision AI</p>
                </div>
                <button onClick={() => setIsStatementModalOpen(false)} className="text-xl text-slate-500 hover:text-white transition-all">×</button>
              </div>

              <div className="space-y-5">
                  <div className="w-full border-2 border-dashed border-indigo-500/30 hover:border-indigo-500/60 transition-colors rounded-2xl p-10 flex flex-col justify-center items-center cursor-pointer bg-indigo-500/5 relative overflow-hidden group">
                      <span className="text-4xl mb-4 group-hover:scale-110 transition-transform">🧾</span>
                      <span className="text-sm text-indigo-400 font-bold uppercase tracking-widest text-center">Click to Upload Document</span>
                      <span className="text-[10px] text-slate-500 font-medium mt-2 text-center max-w-[250px]">Upload a PDF or Image of your bank statement. AI will extract and categorize all transactions.</span>
                      <input 
                          type="file" 
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-[100]" 
                          onChange={handleStatementUpload} 
                          accept=".pdf,image/*" 
                      />
                  </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. ADD SUBSCRIPTION MODAL */}
      {isAddSubModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <form onSubmit={handleAddSubscription} className="w-full max-w-lg bg-[#0A0A0F] border border-white/5 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden animate-in zoom-in-95 duration-300 relative">
            <div className="h-1.5 w-full bg-indigo-500"></div>
            <div className="p-8">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-2xl font-black text-white tracking-tighter uppercase">Track Software</h2>
                  <button type="button" onClick={() => setIsAddSubModalOpen(false)} className="text-2xl text-slate-500 hover:text-white transition-all">×</button>
                </div>

                <div className="space-y-5">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Software Name</label>
                        <input type="text" value={newSubData.service} onChange={(e) => setNewSubData({...newSubData, service: e.target.value})} required className="w-full bg-[#181820] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none focus:border-indigo-500/50 transition-all" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Monthly Cost (INR)</label>
                            <input type="number" value={newSubData.amount} onChange={(e) => setNewSubData({...newSubData, amount: e.target.value})} required className="w-full bg-[#181820] border border-white/5 rounded-xl py-3 px-4 text-lg font-black text-white focus:outline-none focus:border-indigo-500/50 transition-all" />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Estimated Usage</label>
                            <select value={newSubData.usage} onChange={(e) => setNewSubData({...newSubData, usage: e.target.value})} className="w-full bg-[#181820] border border-white/5 rounded-xl py-3 px-4 text-sm font-medium text-white focus:outline-none transition-all">
                                <option value="High">High</option><option value="Medium">Medium</option><option value="Low">Low</option><option value="None">None (Idle)</option>
                            </select>
                        </div>
                    </div>
                </div>
                <button type="submit" className="w-full py-4 mt-8 rounded-xl font-black text-xs tracking-[0.2em] uppercase transition-all shadow-[0_0_15px_rgba(99,102,241,0.3)] hover:shadow-[0_0_25px_rgba(99,102,241,0.5)] active:scale-95 bg-indigo-500 text-white hover:bg-indigo-400">
                    Track Subscription
                </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. PROFORMA INVOICE MODAL (PREMIUM UI) */}
      {isInvoiceModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-4xl bg-[#0A0A0F] border border-white/5 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden animate-in zoom-in-95 duration-300 relative my-8">
            <div className="h-1.5 w-full bg-blue-500"></div>
            <div className="p-10">
                <div className="flex justify-between items-center mb-8">
                  <div>
                    <h2 className="text-2xl font-black text-white tracking-tighter uppercase">Proforma Invoice Generator</h2>
                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-1">Formal tax document with automated GST calculations</p>
                  </div>
                  <button onClick={() => setIsInvoiceModalOpen(false)} className="text-2xl text-slate-500 hover:text-white transition-all">×</button>
                </div>

                <div className="space-y-6">
                  <div className="bg-[#13131A] border border-white/5 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Client / Company Name</label>
                          <input type="text" name="clientName" value={invoiceData.clientName} onChange={handleInvoiceInfoChange} required placeholder="Enter Client Name" className="w-full bg-[#0A0A0F] border border-white/5 rounded-xl py-3 px-4 text-sm font-bold text-white focus:outline-none focus:border-blue-500/50 transition-all" />
                      </div>
                      <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Client GST Number</label>
                          <input type="text" name="clientGst" value={invoiceData.clientGst} onChange={handleInvoiceInfoChange} placeholder="e.g. 27AAPFC7956G1ZW" className="w-full bg-[#0A0A0F] border border-white/5 rounded-xl py-3 px-4 text-sm font-bold text-white focus:outline-none focus:border-blue-500/50 transition-all" />
                      </div>
                      <div className="md:col-span-2 space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 tracking-widest">Client Address</label>
                          <input type="text" name="clientAddress" value={invoiceData.clientAddress} onChange={handleInvoiceInfoChange} placeholder="Full building, street, city, state and zip code" className="w-full bg-[#0A0A0F] border border-white/5 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-blue-500/50 transition-all" />
                      </div>
                  </div>
                  
                  <div className="space-y-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase ml-1 flex justify-between">
                      <span className="tracking-widest">Particulars / Goods</span>
                      <span className="text-blue-400 cursor-pointer hover:text-blue-300 font-black px-3 py-1 bg-blue-500/10 rounded-lg transition-colors" onClick={addInvoiceItem}>+ Add Row</span>
                    </label>
                    
                    <div className="hidden md:grid grid-cols-12 gap-2 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        <div className="col-span-6">Description</div>
                        <div className="col-span-2 text-center">Unit</div>
                        <div className="col-span-1 text-center">Qty</div>
                        <div className="col-span-2 text-right">SITC Rate</div>
                        <div className="col-span-1 text-right">Total</div>
                    </div>

                    <div className="max-h-[300px] overflow-y-auto pr-2 custom-scrollbar space-y-2">
                      {invoiceData.items.map((item, idx) => (
                        <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#13131A] border border-white/5 p-2 rounded-xl">
                          <div className="col-span-6">
                              <input type="text" placeholder="Item description..." value={item.description} onChange={(e) => handleInvoiceItemChange(idx, 'description', e.target.value)} className="w-full bg-transparent py-2 px-3 text-sm text-white focus:outline-none focus:bg-[#0A0A0F] rounded-lg transition-all" />
                          </div>
                          <div className="col-span-2">
                              <select value={item.unit} onChange={(e) => handleInvoiceItemChange(idx, 'unit', e.target.value)} className="w-full bg-transparent py-2 px-2 text-sm text-white focus:outline-none focus:bg-[#0A0A0F] rounded-lg appearance-none text-center">
                                  <option value="Nos">Nos</option><option value="Rmt">Rmt</option><option value="Kg">Kg</option><option value="Ltr">Ltr</option><option value="Set">Set</option>
                              </select>
                          </div>
                          <div className="col-span-1">
                              <input type="number" placeholder="0" value={item.qty} onChange={(e) => handleInvoiceItemChange(idx, 'qty', e.target.value)} className="w-full bg-[#0A0A0F] border border-white/5 rounded-lg py-2 px-1 text-sm text-center font-bold text-white focus:outline-none focus:border-blue-500/50" />
                          </div>
                          <div className="col-span-2">
                              <input type="number" placeholder="0.00" value={item.rate} onChange={(e) => handleInvoiceItemChange(idx, 'rate', e.target.value)} className="w-full bg-[#0A0A0F] border border-white/5 rounded-lg py-2 px-3 text-sm text-right font-bold text-white focus:outline-none focus:border-blue-500/50" />
                          </div>
                          <div className="col-span-1 text-right px-2 font-black text-emerald-400 text-sm">
                              {(item.qty * item.rate).toLocaleString('en-IN')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div className="flex justify-end pt-6 border-t border-white/5">
                      <div className="w-64 space-y-3">
                          <div className="flex justify-between text-xs font-bold text-slate-400">
                              <span className="uppercase tracking-widest">Subtotal:</span>
                              <span>{formatCurrency(invoiceData.items.reduce((s, i) => s + (i.qty * i.rate), 0))}</span>
                          </div>
                          <div className="flex justify-between text-xs font-bold text-slate-400">
                              <span className="uppercase tracking-widest">CGST (9%):</span>
                              <span>{formatCurrency(invoiceData.items.reduce((s, i) => s + (i.qty * i.rate), 0) * 0.09)}</span>
                          </div>
                          <div className="flex justify-between text-xs font-bold text-slate-400">
                              <span className="uppercase tracking-widest">SGST (9%):</span>
                              <span>{formatCurrency(invoiceData.items.reduce((s, i) => s + (i.qty * i.rate), 0) * 0.09)}</span>
                          </div>
                          <div className="flex justify-between text-xl font-black text-white pt-3 border-t border-white/10">
                              <span className="uppercase tracking-widest text-sm self-center">Grand Total:</span>
                              <span className="text-emerald-400">{formatCurrency(invoiceData.items.reduce((s, i) => s + (i.qty * i.rate), 0) * 1.18)}</span>
                          </div>
                      </div>
                  </div>

                  <button onClick={downloadInvoice} className="w-full py-4 mt-6 rounded-xl font-black text-xs tracking-widest uppercase transition-all shadow-[0_0_15px_rgba(59,130,246,0.3)] hover:shadow-[0_0_25px_rgba(59,130,246,0.5)] active:scale-95 bg-blue-500 text-white hover:bg-blue-400">
                      Export PDF Invoice 📥
                  </button>
                </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. STRATEGY (AI) MODAL */}
      {isStrategyModalOpen && (
        <div className="fixed bottom-24 right-8 z-[150] w-[400px] h-[600px] flex flex-col bg-[#0A0A0F] border border-indigo-500/20 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden animate-in slide-in-from-bottom-10 duration-300">
            <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 to-purple-500 shrink-0"></div>
            
            {/* Header */}
            <div className="p-4 border-b border-white/5 flex justify-between items-center bg-[#13131A] shrink-0">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-500/10 rounded-full flex items-center justify-center border border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
                        <span className="text-lg">🤖</span>
                    </div>
                    <div>
                        <h2 className="text-sm font-black text-white tracking-tighter uppercase">FinFlow AI Assistant</h2>
                        <div className="flex items-center gap-1.5 mt-0.5">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                            <p className="text-slate-400 text-[9px] font-bold uppercase tracking-widest">Online & Connected</p>
                        </div>
                    </div>
                </div>
                <button onClick={() => setIsStrategyModalOpen(false)} className="text-2xl text-slate-500 hover:text-white transition-all mb-1 hover:rotate-90">×</button>
            </div>

            {/* Chat History */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-[#0A0A0F] relative">
                {chatMessages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] p-3.5 rounded-2xl text-sm leading-relaxed ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-br-sm' : 'bg-[#13131A] border border-white/5 text-slate-300 rounded-bl-sm'}`}>
                            {msg.text}
                        </div>
                    </div>
                ))}
                {isChatTyping && (
                    <div className="flex justify-start">
                        <div className="bg-[#13131A] border border-white/5 p-4 rounded-2xl rounded-bl-sm flex gap-1.5">
                            <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce"></div>
                            <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                            <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                        </div>
                    </div>
                )}
            </div>

            {/* Chat Input */}
            <div className="p-3 bg-[#13131A] border-t border-white/5 shrink-0">
                <form onSubmit={handleChatSubmit} className="flex gap-2">
                    <input 
                        type="text" 
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Ask about your ledger..." 
                        className="flex-1 bg-[#0A0A0F] border border-white/5 rounded-xl py-3 px-4 text-xs text-white focus:outline-none focus:border-indigo-500/50 transition-all"
                    />
                    <button type="submit" disabled={!chatInput.trim()} className="px-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold rounded-xl transition-all shadow-[0_0_10px_rgba(99,102,241,0.2)]">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
                    </button>
                </form>
            </div>
        </div>
      )}

      {/* FLOATING ACTION BUTTON (GLOBAL ACCESS) */}
      <button 
        onClick={() => setIsStrategyModalOpen(!isStrategyModalOpen)} 
        className="fixed bottom-8 right-8 z-[100] w-14 h-14 bg-indigo-600 hover:bg-indigo-500 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.5)] hover:scale-110 transition-transform duration-300 group"
      >
        <span className={`text-2xl transition-transform duration-300 ${isStrategyModalOpen ? 'rotate-180 scale-0 opacity-0 absolute' : 'rotate-0 scale-100 opacity-100 group-hover:animate-pulse'}`}>🤖</span>
        <svg className={`w-6 h-6 text-white absolute transition-transform duration-300 ${isStrategyModalOpen ? 'rotate-0 scale-100 opacity-100' : '-rotate-180 scale-0 opacity-0'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
      </button>

    </div>
  );
};

const ActionButton = ({ icon, title, desc, onClick }) => (
  <button onClick={onClick} className="flex items-center gap-4 p-4 bg-[#12121A] border border-white/5 rounded-2xl hover:bg-white/[0.05] hover:border-indigo-500/40 transition-all text-left group w-full shadow-lg">
    <div className="w-12 h-12 flex items-center justify-center bg-white/[0.02] rounded-xl group-hover:scale-110 transition-transform border border-white/5 shadow-inner shrink-0">
      <span className="text-2xl drop-shadow-md">{icon}</span>
    </div>
    <div>
      <h3 className="text-[13px] font-black text-white uppercase tracking-widest drop-shadow-[0_0_5px_rgba(255,255,255,0.2)] group-hover:text-indigo-400 transition-colors">{title}</h3>
      <p className="text-[10px] text-indigo-300/80 font-bold uppercase tracking-[0.15em] mt-0.5 group-hover:text-slate-400 transition-colors">{desc}</p>
    </div>
  </button>
);

const NavItem = ({ text, active, onClick }) => (
  <div onClick={onClick} className={`px-6 py-3 rounded-xl cursor-pointer transition-all ${active ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-500 hover:bg-white/5'}`}>
    <span className="text-[10px] font-black uppercase tracking-widest">{text}</span>
  </div>
);

const KPICard = ({ title, amount, badge, badgeColor }) => (
  <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 shadow-xl group hover:border-white/10 transition-all flex flex-col justify-between">
    <div className="flex justify-between items-start mb-4">
      <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.15em] opacity-80 group-hover:text-slate-400 transition-colors">{title}</h3>
      {badge && <div className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${badgeColor}`}>{badge}</div>}
    </div>
    <span className="text-3xl font-black text-white tracking-tighter group-hover:text-indigo-400 transition-colors">{amount}</span>
  </div>
);

export default Home;