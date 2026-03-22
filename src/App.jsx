import React, { useState, useEffect } from 'react';
import { Search, Globe, FileText, Download, Loader2, ChevronDown, ChevronUp, FileSpreadsheet, FileBox, File as FileIcon, Settings } from 'lucide-react';
import { extractSeoData, discoverUrls, performAiAnalysis } from './lib/seoAnalyzer';
import { exportToExcel, exportToPdf, exportToWord } from './lib/reportExporters';

const ReportViewer = ({ reports, selectedReports, setSelectedReports }) => {
  const [expandedIndex, setExpandedIndex] = useState(0);

  const toggleAll = (e) => {
    if (e.target.checked) setSelectedReports(reports.map((_, i) => i));
    else setSelectedReports([]);
  };

  const toggleOne = (idx) => {
    if (selectedReports.includes(idx)) setSelectedReports(selectedReports.filter(i => i !== idx));
    else setSelectedReports([...selectedReports, idx]);
  };

  return (
    <div className="report-viewer-container">
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
        <h2 className="viewer-title" style={{margin: 0}}>Interactive Audit Dashboard</h2>
        {reports.length > 0 && (
          <label style={{display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#cbd5e1', fontSize: '14px'}}>
            <input 
              type="checkbox" 
              checked={selectedReports.length === reports.length} 
              onChange={toggleAll}
              style={{cursor: 'pointer'}} 
            />
            <span>Select All Pages</span>
          </label>
        )}
      </div>
      <div className="report-list">
        {reports.map((report, idx) => (
          <div key={idx} className={`report-item ${expandedIndex === idx ? 'expanded' : ''}`}>
            <div className="report-header" onClick={() => setExpandedIndex(expandedIndex === idx ? -1 : idx)}>
              <div className="report-url-info" style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                <input 
                  type="checkbox" 
                  checked={selectedReports.includes(idx)} 
                  onChange={(e) => {
                    e.stopPropagation();
                    toggleOne(idx);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  style={{cursor: 'pointer'}}
                />
                <Globe size={16} className="text-secondary" />
                <span className="report-url">{report.url}</span>
              </div>
              <div className="report-actions">
                <span className="issue-count">
                  {report.points.filter(p => !!p.isIssue).length} Issues Found
                </span>
                {expandedIndex === idx ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </div>
            </div>
            
            {expandedIndex === idx && (
              <div className="report-details bounce-in">
                <div className="grid-container">
                  {report.points.map((point, pIdx) => (
                    <div key={pIdx} className="point-card">
                      <div className="point-header">
                        <span className="point-id">{pIdx + 1}</span>
                        <h4 className="point-name">{point.name}</h4>
                      </div>
                      <div className="point-content">
                        <div className="data-group">
                          <label>Existing State</label>
                          <p className={point.isIssue ? 'text-error' : 'text-success'}>
                            {point.existing}
                          </p>
                        </div>
                        <div className="data-group">
                          <label>AI Recommendation</label>
                          <p className="text-suggested">{point.suggested}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

const availableCategories = [
  { id: 'ON_PAGE', label: 'On Page SEO' },
  { id: 'TECHNICAL', label: 'Technical SEO' },
  { id: 'OFF_PAGE', label: 'Off Page SEO' },
  { id: 'LOCAL', label: 'Local SEO' },
  { id: 'AIO', label: 'AI Overview Readiness' },
];

function App() {
  const [mode, setMode] = useState('DOMAIN');
  const [domainInput, setDomainInput] = useState('');
  const [pagesInput, setPagesInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState('');
  const [reportReady, setReportReady] = useState(false);
  const [reports, setReports] = useState([]);
  const [selectedReports, setSelectedReports] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState(['ON_PAGE', 'TECHNICAL', 'OFF_PAGE', 'LOCAL', 'AIO']);

  // Local SEO specific states
  const [localBusinessName, setLocalBusinessName] = useState('');
  const [localKeywords, setLocalKeywords] = useState('');
  const [localReportType, setLocalReportType] = useState('FULL');

  // Enterprise specific states
  const [showSettings, setShowSettings] = useState(false);
  const [agencyName, setAgencyName] = useState(() => localStorage.getItem('seo_agencyName') || '');
  const [agencyWebsite, setAgencyWebsite] = useState(() => localStorage.getItem('seo_agencyWebsite') || '');
  const [agencyColor, setAgencyColor] = useState(() => localStorage.getItem('seo_agencyColor') || '#3b82f6');
  const [openAiKey, setOpenAiKey] = useState(() => localStorage.getItem('seo_openAiKey') || '');

  useEffect(() => {
    localStorage.setItem('seo_agencyName', agencyName);
    localStorage.setItem('seo_agencyWebsite', agencyWebsite);
    localStorage.setItem('seo_agencyColor', agencyColor);
    localStorage.setItem('seo_openAiKey', openAiKey);
  }, [agencyName, agencyWebsite, agencyColor, openAiKey]);

  const branding = { agencyName, agencyWebsite, agencyColor };

  const currentInput = mode === 'DOMAIN' ? domainInput : pagesInput;
  const isLocalOnly = selectedCategories.length === 1 && selectedCategories.includes('LOCAL');
  const isLocalEnabled = selectedCategories.includes('LOCAL');

  const handleModeSwitch = (newMode) => {
    setMode(newMode);
    setDomainInput('');
    setPagesInput('');
    setReports([]);
    setSelectedReports([]);
    setReportReady(false);
    setStatus('');
    setLocalBusinessName('');
    setLocalKeywords('');
  };

  const toggleCategory = (id) => {
    if (selectedCategories.includes(id)) {
      setSelectedCategories(selectedCategories.filter(c => c !== id));
    } else {
      setSelectedCategories([...selectedCategories, id]);
    }
  };

  const handleGenerate = async () => {
    if (selectedCategories.length === 0) {
      setStatus('Error: Please select at least one report type.');
      return;
    }

    if (isLocalOnly) {
      if (!localBusinessName.trim()) {
        setStatus('Error: Business Name is required for Local SEO.');
        return;
      }
    } else {
      if (!currentInput.trim()) {
        setStatus('Error: Domain or URLs are required.');
        return;
      }
    }
    
    setIsProcessing(true);
    setReportReady(false);
    setReports([]);
    setSelectedReports([]);
    
    try {
      let urls = [];
      const analysisResults = [];
      const initiallySelected = [];

      if (isLocalOnly) {
        const mockDomain = localBusinessName.replace(/\\s+/g, '-').toLowerCase() + '.local';
        urls = [mockDomain];
      } else {
        if (mode === 'DOMAIN') {
          setStatus(`🔍 Discovering pages on ${domainInput}...`);
          urls = await discoverUrls(domainInput);
          setStatus(`✅ Found ${urls.length} pages. Starting deep analysis...`);
        } else {
          urls = pagesInput.split('\\n').map(u => u.trim()).filter(u => u);
        }
      }

      for (let i = 0; i < urls.length; i++) {
        setStatus(`🧠 Analyzing ${i + 1}/${urls.length}: ${urls[i]}...`);
        let pageData;

        if (isLocalOnly) {
          pageData = {
            url: urls[i],
            title: localBusinessName,
            h1: localBusinessName,
            metaDescription: 'Local business page',
            headings: { h1: 1, h2: 0, h3: 0, h4: 0 },
            images: [],
            internalLinks: 0,
            scripts: 0,
            textLength: 0,
            schema: false,
            isBlocked: false,
            rawText: ''
          };
          const randomDelay = Math.floor(Math.random() * 1000) + 500;
          await new Promise(res => setTimeout(res, randomDelay));
        } else {
          const randomDelay = Math.floor(Math.random() * 2000) + 1500;
          await new Promise(res => setTimeout(res, randomDelay));
          pageData = await extractSeoData(urls[i]);
        }
        
        const aiReport = await performAiAnalysis(pageData, selectedCategories, {
          keywords: localKeywords,
          reportType: localReportType,
          openAiKey: openAiKey
        });
        
        analysisResults.push(aiReport);
        initiallySelected.push(i);
        
        setReports([...analysisResults]);
        setSelectedReports([...initiallySelected]);
      }

      setIsProcessing(false);
      setReportReady(true);
      setStatus(`✅ Audit Complete! Analyzed ${analysisResults.length} items.`);
    } catch (error) {
      console.error('Processing failed:', error);
      setStatus('Error: ' + error.message);
      setIsProcessing(false);
    }
  };

  const getFilteredReports = () => {
    return reports.filter((_, idx) => selectedReports.includes(idx));
  };

  return (
    <div className="app-container">
      <div className="bg-gradient"></div>
      
      <header className="hero-section" style={{position: 'relative'}}>
        <button 
          onClick={() => setShowSettings(!showSettings)}
          style={{
            position: 'absolute', top: '10px', right: '10px', 
            background: 'transparent', border: 'none', color: '#94a3b8', 
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px'
          }}
        >
          <Settings size={20} />
          {showSettings ? 'Close Settings' : 'Enterprise Settings'}
        </button>

        <h1 className="hero-title">{agencyName || "AI SEO Strategist"}</h1>
        <p className="hero-subtitle">
          Transform your search visibility with deep AI-driven on-page analysis. 
          Get actionable insights and structured reports in seconds.
        </p>

        {showSettings && (
          <div style={{
            background: 'rgba(30, 41, 59, 0.9)', 
            border: '1px solid rgba(255,255,255,0.1)', 
            padding: '20px', 
            borderRadius: '12px', 
            marginTop: '20px',
            maxWidth: '600px',
            marginLeft: 'auto',
            marginRight: 'auto',
            textAlign: 'left'
          }}>
            <h3 style={{color: '#f8fafc', marginTop: 0, marginBottom: '15px'}}>White-Label & AI Configuration</h3>
            <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
              <input type="text" placeholder="Agency Name (For Reports & Dashboard)" className="domain-input" value={agencyName} onChange={e => setAgencyName(e.target.value)} />
              <input type="text" placeholder="Agency Website URL (For Footer)" className="domain-input" value={agencyWebsite} onChange={e => setAgencyWebsite(e.target.value)} />
              <div style={{display: 'flex', alignItems: 'center', gap: '10px', color: '#cbd5e1'}}>
                <label>Brand Primary Color (PDF Headers):</label>
                <input type="color" value={agencyColor} onChange={e => setAgencyColor(e.target.value)} style={{background: 'transparent', cursor: 'pointer', border: 'none', padding: 0}} />
              </div>
              <div style={{marginTop: '10px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.1)'}}>
                <label style={{color: '#cbd5e1', display: 'block', marginBottom: '8px'}}>OpenAI API Key (For Semantic Deep Readings):</label>
                <input type="password" placeholder="sk-..." className="domain-input" value={openAiKey} onChange={e => setOpenAiKey(e.target.value)} />
                <p style={{color: '#94a3b8', fontSize: '12px', marginTop: '5px'}}>The key is stored purely securely in localStorage and sent directly to api.openai.com.</p>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="glass-card">
        {!isLocalOnly && (
          <div className="toggle-container">
            <button 
              className={`toggle-btn ${mode === 'DOMAIN' ? 'active' : ''}`}
              onClick={() => handleModeSwitch('DOMAIN')}
            >
              <Globe size={18} />
              Domain Mode
            </button>
            <button 
              className={`toggle-btn ${mode === 'PAGES' ? 'active' : ''}`}
              onClick={() => handleModeSwitch('PAGES')}
            >
              <FileText size={18} />
              Individual Pages
            </button>
          </div>
        )}

        <div className="input-area">
          <div className="category-selection" style={{display: 'flex', flexWrap: 'wrap', gap: '15px', marginBottom: '1.5rem', justifyContent: 'center'}}>
            {availableCategories.map(cat => (
              <label key={cat.id} style={{
                display: 'flex', alignItems: 'center', gap: '8px', 
                backgroundColor: 'rgba(255, 255, 255, 0.05)', 
                padding: '8px 16px', borderRadius: '8px', cursor: 'pointer',
                border: selectedCategories.includes(cat.id) ? `1px solid ${agencyColor}` : '1px solid transparent'
              }}>
                <input 
                  type="checkbox" 
                  checked={selectedCategories.includes(cat.id)}
                  onChange={() => toggleCategory(cat.id)}
                  disabled={isProcessing}
                  style={{cursor: 'pointer'}}
                />
                <span style={{color: '#f8fafc', fontSize: '14px', fontWeight: '500'}}>{cat.label}</span>
              </label>
            ))}
          </div>

          {isLocalEnabled && (
            <div className="local-inputs-container" style={{marginBottom: '1.5rem', padding: '15px', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '8px', border: '1px solid rgba(59, 130, 246, 0.2)'}}>
              <h3 style={{color: '#f8fafc', marginTop: 0, marginBottom: '10px', fontSize: '16px'}}>Local SEO Configuration</h3>
              <input
                type="text"
                className="domain-input"
                style={{marginBottom: '10px'}}
                placeholder="Enter Business Name"
                value={localBusinessName}
                onChange={(e) => setLocalBusinessName(e.target.value)}
                disabled={isProcessing}
              />
              <textarea
                placeholder="Enter target keywords (one per line) to check Map rankings"
                className="pages-textarea"
                style={{minHeight: '80px', marginBottom: '10px'}}
                value={localKeywords}
                onChange={(e) => setLocalKeywords(e.target.value)}
                disabled={isProcessing}
              />
              <div style={{display: 'flex', gap: '20px', color: '#cbd5e1', fontSize: '14px', marginTop: '10px'}}>
                <label style={{display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer'}}>
                  <input 
                    type="radio" 
                    value="FULL" 
                    checked={localReportType === 'FULL'} 
                    onChange={() => setLocalReportType('FULL')}
                    disabled={isProcessing}
                  />
                  Full Local Report (Ranking + Audits)
                </label>
                <label style={{display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer'}}>
                  <input 
                    type="radio" 
                    value="RANK_ONLY" 
                    checked={localReportType === 'RANK_ONLY'} 
                    onChange={() => setLocalReportType('RANK_ONLY')}
                    disabled={isProcessing}
                  />
                  Check Rank Only
                </label>
              </div>
            </div>
          )}

          {!isLocalOnly && (
            <div className="textarea-container">
              {mode === 'DOMAIN' ? (
                <input
                  type="text"
                  className="domain-input"
                  placeholder="Enter domain (e.g., google.com)"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  disabled={isProcessing}
                />
              ) : (
                <textarea
                  placeholder="Enter URLs (up to 10 recommended, one per line)"
                  className="pages-textarea"
                  value={pagesInput}
                  onChange={(e) => setPagesInput(e.target.value)}
                  disabled={isProcessing}
                />
              )}
            </div>
          )}

          <button 
            className="action-btn"
            onClick={handleGenerate}
            style={{background: agencyColor}}
            disabled={
              isProcessing || 
              selectedCategories.length === 0 || 
              (isLocalOnly ? !localBusinessName.trim() : !currentInput.trim())
            }
          >
            {isProcessing ? (
              <>
                <Loader2 className="loader" />
                {status}
              </>
            ) : (
              <>
                <Search size={20} />
                Generate Deep SEO Report
              </>
            )}
          </button>

          {reportReady && (
            <div className="success-area bounce-in">
              <ReportViewer 
                reports={reports} 
                selectedReports={selectedReports} 
                setSelectedReports={setSelectedReports} 
              />
              
              <div className="download-options">
                <h3 className="download-title">
                  Export Selected Reports ({selectedReports.length})
                </h3>
                <div className="download-grid">
                  <button 
                    className="download-btn excel" 
                    onClick={() => exportToExcel(getFilteredReports(), branding)}
                    disabled={selectedReports.length === 0}
                  >
                    <FileSpreadsheet size={20} />
                    <span>Excel (.xlsx)</span>
                  </button>
                  <button 
                    className="download-btn pdf" 
                    onClick={() => exportToPdf(getFilteredReports(), branding)}
                    disabled={selectedReports.length === 0}
                  >
                    <FileBox size={20} />
                    <span>PDF (.pdf)</span>
                  </button>
                  <button 
                    className="download-btn word" 
                    onClick={() => exportToWord(getFilteredReports(), branding)}
                    disabled={selectedReports.length === 0}
                  >
                    <FileIcon size={20} />
                    <span>Word (.docx)</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="footer">
        <p>© 2026 {agencyName || 'AI SEO Strategist'}. Powered by Enterprise AI.</p>
      </footer>
    </div>
  );
}

export default App;
