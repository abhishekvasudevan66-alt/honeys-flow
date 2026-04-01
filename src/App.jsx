import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "./supabaseClient";
import mammoth from "mammoth";
import logo from "./assets/logo.png";

function App() {
  // ==================== AUTH STATE ====================
  const [session, setSession] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  // ==================== MOBILE DETECTION ====================
  const [isMobile, setIsMobile] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // ==================== ONBOARDING STATE ====================
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  // ==================== CARD STATE ====================
  const [cards, setCards] = useState([]);
  const [selectedCard, setSelectedCard] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editingCardId, setEditingCardId] = useState(null);
  const [cardCompleted, setCardCompleted] = useState(false);
  const [autoAdvanceTimer, setAutoAdvanceTimer] = useState(null);
  const [draggedCardId, setDraggedCardId] = useState(null);
  const [dragOverCardId, setDragOverCardId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [readingTime, setReadingTime] = useState(0);

  // ==================== SEARCH STATE ====================
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const drawerRef = useRef(null);
  const drawerButtonRef = useRef(null);
  const settingsButtonRef = useRef(null);

  // ==================== FULLSCREEN STATE ====================
  const [isFullscreen, setIsFullscreen] = useState(false);

  // ==================== SIDEBAR STATE ====================
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const [isResizing, setIsResizing] = useState(false);

  // ==================== TELEPROMPTER STATE ====================
  const [sentences, setSentences] = useState([]);
  const [words, setWords] = useState([]);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [currentSentenceIndex, setCurrentSentenceIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.75);
  const [manualSpeedInput, setManualSpeedInput] = useState("0.75");
  const [showSettings, setShowSettings] = useState(false);
  const [autoAdvanceEnabled, setAutoAdvanceEnabled] = useState(true);
  const [autoStartEnabled, setAutoStartEnabled] = useState(true);

  // ==================== REFS ====================
  const scrollContainerRef = useRef(null);
  const wordRefs = useRef([]);
  const wordPositionsRef = useRef([]);
  const wordIntervalRef = useRef(null);
  const isMountedRef = useRef(true);

  // ==================== DETECT MOBILE SCREEN SIZE ====================
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
      if (window.innerWidth > 768) {
        setIsDrawerOpen(false);
      }
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // ==================== CLOSE DRAWER WHEN CLICKING OUTSIDE ====================
  useEffect(() => {
    if (!isMobile) return;
    
    const handleClickOutside = (e) => {
      if (isDrawerOpen && drawerRef.current && !drawerRef.current.contains(e.target)) {
        if (drawerButtonRef.current && drawerButtonRef.current.contains(e.target)) {
          return;
        }
        setIsDrawerOpen(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isMobile, isDrawerOpen]);

  // ==================== HELPER FUNCTIONS ====================
  const calculateReadingTime = useCallback((content, currentSpeed) => {
    if (!content) return 0;
    const wordCount = content.trim().split(/\s+/).length;
    const wordsPerMinute = 150 * currentSpeed;
    const minutes = Math.ceil(wordCount / wordsPerMinute);
    return minutes;
  }, []);

  useEffect(() => {
    const content = isEditing ? editContent : selectedCard?.content;
    if (content) {
      const time = calculateReadingTime(content, speed);
      setReadingTime(time);
    } else {
      setReadingTime(0);
    }
  }, [selectedCard, isEditing, editContent, speed, calculateReadingTime]);

  // ==================== ONBOARDING ====================
  useEffect(() => {
    if (currentUser) {
      const hasSeenOnboarding = localStorage.getItem(`hasSeenOnboarding_${currentUser.id}`);
      if (!hasSeenOnboarding) {
        setShowOnboarding(true);
      }
    }
  }, [currentUser]);

  const closeOnboarding = () => {
    if (dontShowAgain && currentUser) {
      localStorage.setItem(`hasSeenOnboarding_${currentUser.id}`, "true");
    }
    setShowOnboarding(false);
  };

  // ==================== FILE IMPORT ====================
  const handleFileImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsLoading(true);
    try {
      let content = "";
      let title = file.name.replace(/\.[^/.]+$/, "");

      const fileExtension = file.name.split('.').pop().toLowerCase();

      if (fileExtension === 'txt' || fileExtension === 'md' || fileExtension === 'rtf') {
        content = await file.text();
      } else if (fileExtension === 'docx') {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        content = result.value;
      } else {
        alert("Unsupported file format. Please use .txt, .docx, .md, or .rtf");
        return;
      }

      setEditTitle(title);
      setEditContent(content);
      setEditingCardId(null);
      setIsEditing(false);
      setShowForm(true);
      
      e.target.value = "";
    } catch (err) {
      console.error("Error importing file:", err);
      alert("Failed to import file: " + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // ==================== FULLSCREEN FUNCTIONS ====================
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // ==================== SEARCH FUNCTION ====================
  useEffect(() => {
    if (searchQuery.trim() === "") {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    const query = searchQuery.toLowerCase();
    const results = cards.filter(card => 
      card.title?.toLowerCase().includes(query)
    );
    setSearchResults(results);
    setShowSearchResults(results.length > 0);
  }, [searchQuery, cards]);

  const handleSearchSelect = (card) => {
    setSelectedCard(card);
    setSearchQuery("");
    setShowSearchResults(false);
    resetAutoAdvanceTimer();
    if (isMobile) setIsDrawerOpen(false);
  };

  // ==================== CARD REORDERING ====================
  const handleDragStart = (e, cardId) => {
    if (isMobile) return;
    setDraggedCardId(cardId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", cardId);
  };

  const handleDragOver = (e, cardId) => {
    if (isMobile) return;
    e.preventDefault();
    if (draggedCardId !== cardId) {
      setDragOverCardId(cardId);
    }
  };

  const handleDragLeave = () => {
    if (isMobile) return;
    setDragOverCardId(null);
  };

  const handleDrop = (e, targetCardId) => {
    if (isMobile) return;
    e.preventDefault();
    if (!draggedCardId || draggedCardId === targetCardId) {
      setDraggedCardId(null);
      setDragOverCardId(null);
      return;
    }

    const draggedIndex = cards.findIndex(c => c.id === draggedCardId);
    const targetIndex = cards.findIndex(c => c.id === targetCardId);
    
    if (draggedIndex === -1 || targetIndex === -1) return;

    const newCards = [...cards];
    const [removed] = newCards.splice(draggedIndex, 1);
    newCards.splice(targetIndex, 0, removed);

    setCards(newCards);
    
    if (selectedCard?.id === draggedCardId) {
      setSelectedCard(newCards[targetIndex]);
    }

    setDraggedCardId(null);
    setDragOverCardId(null);
  };

  const handleDragEnd = () => {
    if (isMobile) return;
    setDraggedCardId(null);
    setDragOverCardId(null);
  };

  // ==================== CARD FUNCTIONS ====================
  const loadCards = useCallback(async () => {
    if (!currentUser) return;
    
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("cards")
        .select("*")
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: true });

      if (error) throw error;

      if (isMountedRef.current) {
        setCards(data || []);
        
        if (data && data.length > 0) {
          if (selectedCard) {
            const stillExists = data.find(c => c.id === selectedCard.id);
            if (!stillExists) {
              setSelectedCard(data[0]);
            }
          } else {
            setSelectedCard(data[0]);
          }
        } else {
          setSelectedCard(null);
          setSentences([]);
          setWords([]);
        }
      }
    } catch (err) {
      console.error("Error loading cards:", err);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [currentUser, selectedCard]);

  useEffect(() => {
    if (currentUser) {
      loadCards();
    }
  }, [currentUser]);

  async function createCard() {
    if (!currentUser) {
      alert("Please log in again");
      return;
    }
    
    if (!editTitle.trim() && !editContent.trim()) {
      alert("Please add a title or content");
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("cards")
        .insert([{ 
          title: editTitle.trim() || "Untitled", 
          content: editContent || "", 
          user_id: currentUser.id
        }])
        .select();

      if (error) throw error;

      if (data?.length > 0) {
        setShowForm(false);
        setEditTitle("");
        setEditContent("");
        setEditingCardId(null);
        setIsEditing(false);
        await loadCards();
      }
    } catch (err) {
      console.error("Error creating card:", err);
      alert("Failed to create card: " + err.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function updateCard() {
    if (!editTitle.trim()) {
      alert("Title cannot be empty");
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from("cards")
        .update({ title: editTitle.trim(), content: editContent })
        .eq("id", editingCardId)
        .eq("user_id", currentUser.id);

      if (error) throw error;

      await loadCards();
      setIsEditing(false);
      setEditTitle("");
      setEditContent("");
      setEditingCardId(null);
      setShowForm(false);
    } catch (err) {
      console.error("Error updating card:", err);
      alert("Failed to update card: " + err.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function deleteCard(cardId) {
    if (!confirm("Are you sure you want to delete this card?")) return;
    
    if (!currentUser) return;
    
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from("cards")
        .delete()
        .eq("id", cardId)
        .eq("user_id", currentUser.id);
      
      if (error) throw error;
      
      await loadCards();
      
    } catch (err) {
      console.error("Error deleting card:", err);
      alert("Failed to delete card: " + err.message);
    } finally {
      setIsLoading(false);
    }
  }

  function startEditCard(card) {
    if (isPlaying) return;
    setEditTitle(card.title);
    setEditContent(card.content);
    setEditingCardId(card.id);
    setIsEditing(true);
    setShowForm(true);
    if (isMobile) setIsDrawerOpen(false);
  }

  function cancelForm() {
    setShowForm(false);
    setIsEditing(false);
    setEditTitle("");
    setEditContent("");
    setEditingCardId(null);
  }

  const resetAllState = useCallback(() => {
    setCards([]);
    setSelectedCard(null);
    setSentences([]);
    setWords([]);
    setCurrentWordIndex(0);
    setCurrentSentenceIndex(0);
    setIsPlaying(false);
    setCardCompleted(false);
    setShowForm(false);
    setIsEditing(false);
    setEditTitle("");
    setEditContent("");
    setEditingCardId(null);
    setSearchQuery("");
    setSearchResults([]);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, []);

  // ==================== AUTH FUNCTIONS ====================
  useEffect(() => {
    isMountedRef.current = true;
    
    checkSession();
    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (!isMountedRef.current) return;
        
        setSession(session);
        if (session?.user) {
          setCurrentUser(session.user);
        } else {
          setCurrentUser(null);
          resetAllState();
        }
      }
    );
    
    return () => {
      isMountedRef.current = false;
      listener.subscription.unsubscribe();
    };
  }, [resetAllState]);

  async function checkSession() {
    const { data } = await supabase.auth.getSession();
    if (!isMountedRef.current) return;
    
    setSession(data.session);
    if (data.session?.user) {
      setCurrentUser(data.session.user);
    } else {
      setCurrentUser(null);
      resetAllState();
    }
  }

  async function loginAsGuest() {
    resetAllState();
    const { data } = await supabase.auth.signInAnonymously();
    if (data.user && isMountedRef.current) {
      setCurrentUser(data.user);
    }
  }

  async function loginWithGoogle() {
    resetAllState();
    await supabase.auth.signInWithOAuth({ provider: "google" });
  }

  async function logout() {
    stopWordProgression();
    await supabase.auth.signOut();
    resetAllState();
    setCurrentUser(null);
  }

  // ==================== SENTENCE & WORD PROCESSING ====================
  useEffect(() => {
    if (selectedCard?.content) {
      const splitSentences = selectedCard.content
        .split(/(?<=[.!?])\s+/)
        .filter((s) => s.trim() !== "");
      
      setSentences(splitSentences);
      
      const allWords = [];
      splitSentences.forEach((sentence, sentenceIdx) => {
        const sentenceWords = sentence.match(/\S+\s*/g) || [];
        sentenceWords.forEach((word) => {
          allWords.push({
            text: word,
            sentenceIndex: sentenceIdx,
            globalIndex: allWords.length
          });
        });
      });
      
      setWords(allWords);
      setCurrentWordIndex(0);
      setCurrentSentenceIndex(0);
      setCardCompleted(false);
      wordRefs.current = [];
      wordPositionsRef.current = [];
      
      if (autoAdvanceTimer) clearTimeout(autoAdvanceTimer);
      stopWordProgression();
      setIsPlaying(false);
      
      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;
        }
      }, 150);
    }
  }, [selectedCard]);

  // ==================== WORD POSITION TRACKING ====================
  useEffect(() => {
    if (words.length > 0 && scrollContainerRef.current) {
      setTimeout(() => {
        const positions = [];
        wordRefs.current.forEach((el, idx) => {
          if (el) {
            const rect = el.getBoundingClientRect();
            const containerRect = scrollContainerRef.current.getBoundingClientRect();
            positions.push(rect.top - containerRect.top + scrollContainerRef.current.scrollTop);
          } else {
            positions.push(null);
          }
        });
        wordPositionsRef.current = positions;
      }, 150);
    }
  }, [words]);

  // ==================== WORD PROGRESSION ENGINE ====================
  const stopWordProgression = useCallback(() => {
    if (wordIntervalRef.current) {
      clearInterval(wordIntervalRef.current);
      wordIntervalRef.current = null;
    }
  }, []);

  const scrollToWord = useCallback((wordIndex) => {
    if (wordPositionsRef.current[wordIndex] !== undefined && scrollContainerRef.current) {
      const containerHeight = scrollContainerRef.current.clientHeight;
      const wordPosition = wordPositionsRef.current[wordIndex];
      const targetScroll = wordPosition - (containerHeight / 2) + 40;
      
      scrollContainerRef.current.scrollTo({
        top: Math.max(0, targetScroll),
        behavior: 'smooth'
      });
    }
  }, []);

  const advanceToNextWord = useCallback(() => {
    setCurrentWordIndex((prev) => {
      if (prev < words.length - 1) {
        const nextIndex = prev + 1;
        const nextWord = words[nextIndex];
        
        if (nextWord) {
          setCurrentSentenceIndex(nextWord.sentenceIndex);
        }
        
        scrollToWord(nextIndex);
        return nextIndex;
      } else {
        stopWordProgression();
        setIsPlaying(false);
        setCardCompleted(true);
        
        if (autoAdvanceEnabled) {
          const currentCardIndex = cards.findIndex(c => c.id === selectedCard?.id);
          const nextCard = cards[currentCardIndex + 1];
          
          if (nextCard) {
            if (autoAdvanceTimer) clearTimeout(autoAdvanceTimer);
            
            const timer = setTimeout(() => {
              setSelectedCard(nextCard);
              setCardCompleted(false);
              if (autoStartEnabled) {
                setIsPlaying(true);
              }
            }, 5000);
            
            setAutoAdvanceTimer(timer);
          }
        }
        
        return prev;
      }
    });
  }, [words, scrollToWord, stopWordProgression, autoAdvanceEnabled, autoStartEnabled, cards, selectedCard, autoAdvanceTimer]);

  useEffect(() => {
    if (isPlaying && !cardCompleted && words.length > 0) {
      stopWordProgression();
      
      const timePerWord = (1 / speed) * 380;
      wordIntervalRef.current = setInterval(() => {
        advanceToNextWord();
      }, timePerWord);
    } else if (!isPlaying || cardCompleted) {
      stopWordProgression();
    }
    
    return () => stopWordProgression();
  }, [isPlaying, speed, words.length, cardCompleted, advanceToNextWord, stopWordProgression]);

  // ==================== RESET AUTO-ADVANCE TIMER ====================
  const resetAutoAdvanceTimer = useCallback(() => {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      setAutoAdvanceTimer(null);
    }
  }, [autoAdvanceTimer]);

  // ==================== MANUAL NAVIGATION ====================
  const goToPreviousCard = useCallback(() => {
    resetAutoAdvanceTimer();
    if (cards.length === 0 || !selectedCard) return;
    
    const currentIndex = cards.findIndex(c => c.id === selectedCard.id);
    
    if (currentIndex > 0) {
      setSelectedCard(cards[currentIndex - 1]);
      if (isMobile) setIsDrawerOpen(false);
    }
  }, [cards, selectedCard, resetAutoAdvanceTimer, isMobile]);

  const goToNextCard = useCallback(() => {
    resetAutoAdvanceTimer();
    if (cards.length === 0 || !selectedCard) return;
    
    const currentIndex = cards.findIndex(c => c.id === selectedCard.id);
    
    if (currentIndex < cards.length - 1) {
      setSelectedCard(cards[currentIndex + 1]);
      if (isMobile) setIsDrawerOpen(false);
    }
  }, [cards, selectedCard, resetAutoAdvanceTimer, isMobile]);

  const goToPreviousSentence = useCallback(() => {
    resetAutoAdvanceTimer();
    if (cardCompleted || words.length === 0) return;
    
    const currentWord = words[currentWordIndex];
    if (currentWord && currentWord.sentenceIndex > 0) {
      const prevSentenceFirstWordIndex = words.findIndex(w => w.sentenceIndex === currentWord.sentenceIndex - 1);
      if (prevSentenceFirstWordIndex !== -1) {
        setCurrentWordIndex(prevSentenceFirstWordIndex);
        setCurrentSentenceIndex(currentWord.sentenceIndex - 1);
        scrollToWord(prevSentenceFirstWordIndex);
      }
    }
  }, [currentWordIndex, words, cardCompleted, scrollToWord, resetAutoAdvanceTimer]);

  const goToNextSentence = useCallback(() => {
    resetAutoAdvanceTimer();
    if (cardCompleted || words.length === 0) return;
    
    const currentWord = words[currentWordIndex];
    if (currentWord && currentWord.sentenceIndex < sentences.length - 1) {
      const nextSentenceFirstWordIndex = words.findIndex(w => w.sentenceIndex === currentWord.sentenceIndex + 1);
      if (nextSentenceFirstWordIndex !== -1) {
        setCurrentWordIndex(nextSentenceFirstWordIndex);
        setCurrentSentenceIndex(currentWord.sentenceIndex + 1);
        scrollToWord(nextSentenceFirstWordIndex);
      }
    }
  }, [currentWordIndex, words, sentences.length, cardCompleted, scrollToWord, resetAutoAdvanceTimer]);

  const jumpToStart = useCallback(() => {
    resetAutoAdvanceTimer();
    setCurrentWordIndex(0);
    setCurrentSentenceIndex(0);
    setCardCompleted(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [resetAutoAdvanceTimer]);

  const jumpToEnd = useCallback(() => {
    resetAutoAdvanceTimer();
    if (words.length > 0) {
      setCurrentWordIndex(words.length - 1);
      setCurrentSentenceIndex(sentences.length - 1);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ 
          top: scrollContainerRef.current.scrollHeight, 
          behavior: 'smooth' 
        });
      }
    }
  }, [words.length, sentences.length, resetAutoAdvanceTimer]);

  const handleWordClick = useCallback((index) => {
    if (isPlaying) return;
    resetAutoAdvanceTimer();
    setCurrentWordIndex(index);
    setCurrentSentenceIndex(words[index]?.sentenceIndex || 0);
    setCardCompleted(false);
    scrollToWord(index);
  }, [isPlaying, words, scrollToWord, resetAutoAdvanceTimer]);

  // ==================== PLAY/PAUSE HANDLER ====================
  const handlePlayPause = useCallback(() => {
    resetAutoAdvanceTimer();
    
    if (cardCompleted) {
      setCardCompleted(false);
      setCurrentWordIndex(0);
      setCurrentSentenceIndex(0);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
      setIsPlaying(true);
    } else {
      setIsPlaying(!isPlaying);
    }
  }, [cardCompleted, isPlaying, resetAutoAdvanceTimer]);

  // ==================== TAP TELEPROMPTER TO PLAY/PAUSE ====================
  const handleTeleprompterTap = useCallback(() => {
    if (isMobile && !isPlaying && !cardCompleted && words.length > 0) {
      handlePlayPause();
    }
  }, [isMobile, isPlaying, cardCompleted, words.length, handlePlayPause]);

  // ==================== SWIPE GESTURES ====================
  useEffect(() => {
    if (!isMobile) return;
    
    const teleprompterElement = scrollContainerRef.current;
    if (!teleprompterElement) return;
    
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    
    const handleTouchStart = (e) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchStartTime = Date.now();
    };
    
    const handleTouchEnd = (e) => {
      const touchEndX = e.changedTouches[0].clientX;
      const touchEndY = e.changedTouches[0].clientY;
      const diffX = touchEndX - touchStartX;
      const diffY = touchEndY - touchStartY;
      const diffTime = Date.now() - touchStartTime;
      
      if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 50 && diffTime < 300) {
        if (diffX > 0) {
          goToPreviousCard();
        } else {
          goToNextCard();
        }
      }
    };
    
    teleprompterElement.addEventListener('touchstart', handleTouchStart);
    teleprompterElement.addEventListener('touchend', handleTouchEnd);
    
    return () => {
      teleprompterElement.removeEventListener('touchstart', handleTouchStart);
      teleprompterElement.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isMobile, goToPreviousCard, goToNextCard]);

  // ==================== SPEED CONTROL ====================
  const updateSpeed = useCallback((newSpeed) => {
    const clampedSpeed = Math.min(2.0, Math.max(0.25, newSpeed));
    setSpeed(clampedSpeed);
    setManualSpeedInput(clampedSpeed.toFixed(2));
  }, []);

  const handleManualSpeedChange = useCallback((e) => {
    const value = e.target.value;
    setManualSpeedInput(value);
    const numValue = parseFloat(value);
    if (!isNaN(numValue) && numValue >= 0.25 && numValue <= 2.0) {
      updateSpeed(numValue);
    }
  }, [updateSpeed]);

  // ==================== KEYBOARD SHORTCUTS ====================
  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeElement = document.activeElement;
      if (activeElement?.tagName === 'INPUT' || activeElement?.tagName === 'TEXTAREA') {
        return;
      }
      
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        }
        return;
      }
      
      if (e.code === 'F11') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      
      switch (e.code) {
        case 'Space':
          e.preventDefault();
          handlePlayPause();
          break;
        case 'ArrowDown':
          e.preventDefault();
          if (e.shiftKey) {
            jumpToEnd();
          } else {
            goToNextSentence();
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          if (e.shiftKey) {
            jumpToStart();
          } else {
            goToPreviousSentence();
          }
          break;
        case 'ArrowRight':
          e.preventDefault();
          goToNextCard();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          goToPreviousCard();
          break;
        case 'Equal':
        case 'NumpadAdd':
          e.preventDefault();
          updateSpeed(speed + 0.1);
          break;
        case 'Minus':
        case 'NumpadSubtract':
          e.preventDefault();
          updateSpeed(speed - 0.1);
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePlayPause, goToNextSentence, goToPreviousSentence, jumpToStart, jumpToEnd, goToNextCard, goToPreviousCard, speed, updateSpeed, toggleFullscreen]);

  // ==================== SIDEBAR RESIZE LOGIC ====================
  useEffect(() => {
    const savedWidth = localStorage.getItem('sidebarWidth');
    if (savedWidth) {
      setSidebarWidth(parseInt(savedWidth));
    }
  }, []);

  useEffect(() => {
    function handleMouseMove(e) {
      if (!isResizing) return;
      
      const newWidth = e.clientX;
      if (newWidth > 200 && newWidth < 500) {
        setSidebarWidth(newWidth);
        localStorage.setItem('sidebarWidth', newWidth);
      }
    }

    function handleMouseUp() {
      setIsResizing(false);
    }

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizing]);

// ==================== SETTINGS PANEL (TOP-LEVEL COMPONENT) ====================
function SettingsPanel({ 
  speed, 
  manualSpeedInput, 
  autoAdvanceEnabled, 
  autoStartEnabled,
  isMobile,
  onSpeedChange, 
  onManualSpeedChange, 
  onAutoAdvanceChange, 
  onAutoStartChange, 
  onClose 
}) {
  const [activeTab, setActiveTab] = useState("settings");
  const panelRef = useRef(null);
  const settingsButtonRef = useRef(null); // Note: This ref needs to be passed or use a different approach

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        // You'll need to handle the button ref differently
        onClose();
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  // Smooth slider - commits only on release
  const handleSliderCommit = (e) => {
    onSpeedChange(parseFloat(e.target.value));
  };

  // For visual feedback during drag (no state update)
  const handleSliderDrag = (e) => {
    // No React state update here - just let the native slider move
  };

  return (
    <div
      ref={panelRef}
      style={{
        position: "fixed",
        top: "70px",
        right: "20px",
        background: "#1A1A1A",
        border: "1px solid #2A2A2A",
        borderRadius: "16px",
        boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
        zIndex: 1000,
        width: "420px",
        maxWidth: "calc(100vw - 40px)",
        maxHeight: "80vh",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        backdropFilter: "blur(8px)",
        backgroundColor: "rgba(26, 26, 26, 0.98)"
      }}
    >
      {/* Header with Close Button */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "16px 20px 12px 20px",
        borderBottom: "1px solid #2A2A2A"
      }}>
        <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "600", color: "#F5F5F5" }}>Settings</h3>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            fontSize: "18px",
            cursor: "pointer",
            color: "#8A8A8A",
            padding: "4px",
            borderRadius: "6px",
            transition: "all 0.2s"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = "#B8860B";
            e.currentTarget.style.background = "rgba(184, 134, 11, 0.1)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = "#8A8A8A";
            e.currentTarget.style.background = "none";
          }}
        >
          ✕
        </button>
      </div>

      {/* Tabs */}
      <div style={{
        display: "flex",
        borderBottom: "1px solid #2A2A2A",
        padding: "0 20px"
      }}>
        <button
          onClick={() => setActiveTab("settings")}
          style={{
            padding: "12px 0",
            marginRight: "24px",
            background: "none",
            border: "none",
            fontSize: "14px",
            fontWeight: activeTab === "settings" ? "600" : "400",
            color: activeTab === "settings" ? "#B8860B" : "#8A8A8A",
            cursor: "pointer",
            borderBottom: activeTab === "settings" ? "2px solid #B8860B" : "2px solid transparent",
            transition: "all 0.2s"
          }}
        >
          ⚙️ Settings
        </button>
        <button
          onClick={() => setActiveTab("help")}
          style={{
            padding: "12px 0",
            background: "none",
            border: "none",
            fontSize: "14px",
            fontWeight: activeTab === "help" ? "600" : "400",
            color: activeTab === "help" ? "#B8860B" : "#8A8A8A",
            cursor: "pointer",
            borderBottom: activeTab === "help" ? "2px solid #B8860B" : "2px solid transparent",
            transition: "all 0.2s"
          }}
        >
          ❓ Help & Info
        </button>
      </div>

      {/* Scrollable Content */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        padding: "20px"
      }}>
        
        {/* SETTINGS TAB */}
        {activeTab === "settings" && (
          <div>
            {/* Playback Section */}
            <div style={{ marginBottom: "28px" }}>
              <h5 style={{ margin: "0 0 12px 0", fontSize: "14px", color: "#B8860B", fontWeight: "600" }}>🎮 Playback</h5>
              <div style={{ marginBottom: "12px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", color: "#F5F5F5" }}>
                  <input
                    type="checkbox"
                    checked={autoAdvanceEnabled}
                    onChange={(e) => onAutoAdvanceChange(e.target.checked)}
                    style={{ width: "18px", height: "18px", cursor: "pointer", accentColor: "#B8860B" }}
                  />
                  <span style={{ fontSize: "14px" }}>Auto-advance to next card after completion (5s)</span>
                </label>
              </div>
              <div>
                <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", color: "#F5F5F5" }}>
                  <input
                    type="checkbox"
                    checked={autoStartEnabled}
                    onChange={(e) => onAutoStartChange(e.target.checked)}
                    style={{ width: "18px", height: "18px", cursor: "pointer", accentColor: "#B8860B" }}
                  />
                  <span style={{ fontSize: "14px" }}>Auto-start playback on new card</span>
                </label>
              </div>
            </div>

            {/* Speed Section */}
            <div>
              <h5 style={{ margin: "0 0 12px 0", fontSize: "14px", color: "#B8860B", fontWeight: "600" }}>⚡ Speed</h5>
              <div style={{ marginBottom: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <button
                    onClick={() => onSpeedChange(speed - 0.05)}
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "18px",
                      border: "1px solid #2A2A2A",
                      background: "#0F0F0F",
                      cursor: "pointer",
                      color: "#F5F5F5",
                      fontSize: "18px"
                    }}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    value={manualSpeedInput}
                    onChange={onManualSpeedChange}
                    step="0.01"
                    min="0.25"
                    max="2.0"
                    style={{
                      width: "80px",
                      padding: "8px",
                      textAlign: "center",
                      borderRadius: "8px",
                      border: "1px solid #2A2A2A",
                      background: "#0F0F0F",
                      color: "#F5F5F5",
                      fontSize: "14px"
                    }}
                  />
                  <button
                    onClick={() => onSpeedChange(speed + 0.05)}
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "18px",
                      border: "1px solid #2A2A2A",
                      background: "#0F0F0F",
                      cursor: "pointer",
                      color: "#F5F5F5",
                      fontSize: "18px"
                    }}
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="0.25"
                max="2.0"
                step="0.01"
                defaultValue={speed}
                onMouseUp={handleSliderCommit}
                onTouchEnd={handleSliderCommit}
                style={{
                  width: "100%",
                  accentColor: "#B8860B",
                  cursor: "pointer"
                }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px", fontSize: "11px", color: "#8A8A8A" }}>
                <span>0.25x</span>
                <span>1.0x</span>
                <span>2.0x</span>
              </div>
            </div>
          </div>
        )}

        {/* HELP & INFO TAB */}
        {activeTab === "help" && (
          <div>
            {/* Keyboard Shortcuts */}
            <div style={{ marginBottom: "28px" }}>
              <h5 style={{ margin: "0 0 12px 0", fontSize: "14px", color: "#B8860B", fontWeight: "600" }}>⌨️ Keyboard Shortcuts (Desktop)</h5>
              <div style={{
                background: "#0F0F0F",
                borderRadius: "12px",
                padding: "12px 16px",
                border: "1px solid #2A2A2A"
              }}>
                <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "10px 16px", fontSize: "13px" }}>
                  <span style={{ color: "#B8860B", fontFamily: "monospace" }}>Space</span>
                  <span style={{ color: "#F5F5F5" }}>Play / Pause</span>
                  
                  <span style={{ color: "#B8860B", fontFamily: "monospace" }}>↑ / ↓</span>
                  <span style={{ color: "#F5F5F5" }}>Previous / Next sentence</span>
                  
                  <span style={{ color: "#B8860B", fontFamily: "monospace" }}>Shift + ↑ / ↓</span>
                  <span style={{ color: "#F5F5F5" }}>Jump to start / end</span>
                  
                  <span style={{ color: "#B8860B", fontFamily: "monospace" }}>← / →</span>
                  <span style={{ color: "#F5F5F5" }}>Previous / Next card</span>
                  
                  <span style={{ color: "#B8860B", fontFamily: "monospace" }}>+ / -</span>
                  <span style={{ color: "#F5F5F5" }}>Increase / Decrease speed</span>
                  
                  <span style={{ color: "#B8860B", fontFamily: "monospace" }}>Ctrl + K</span>
                  <span style={{ color: "#F5F5F5" }}>Focus search</span>
                  
                  <span style={{ color: "#B8860B", fontFamily: "monospace" }}>F11</span>
                  <span style={{ color: "#F5F5F5" }}>Fullscreen mode</span>
                </div>
              </div>
            </div>

            {/* Mobile Gestures */}
            <div style={{ marginBottom: "28px" }}>
              <h5 style={{ margin: "0 0 12px 0", fontSize: "14px", color: "#B8860B", fontWeight: "600" }}>📱 Mobile Gestures</h5>
              <div style={{
                background: "#0F0F0F",
                borderRadius: "12px",
                padding: "12px 16px",
                border: "1px solid #2A2A2A"
              }}>
                <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "10px 16px", fontSize: "13px" }}>
                  <span style={{ color: "#B8860B", fontSize: "18px" }}>← →</span>
                  <span style={{ color: "#F5F5F5" }}>Swipe left / right to switch cards</span>
                  
                  <span style={{ color: "#B8860B", fontSize: "18px" }}>👆 Tap</span>
                  <span style={{ color: "#F5F5F5" }}>Tap on teleprompter text to play / pause</span>
                  
                  <span style={{ color: "#B8860B", fontSize: "18px" }}>☰</span>
                  <span style={{ color: "#F5F5F5" }}>Tap hamburger icon to open card drawer</span>
                </div>
              </div>
            </div>

            {/* Supported Files */}
            <div style={{ marginBottom: "28px" }}>
              <h5 style={{ margin: "0 0 12px 0", fontSize: "14px", color: "#B8860B", fontWeight: "600" }}>📁 Supported Files</h5>
              <div style={{
                background: "#0F0F0F",
                borderRadius: "12px",
                padding: "12px 16px",
                border: "1px solid #2A2A2A"
              }}>
                <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "8px" }}>
                  <span style={{ background: "#2A2A2A", padding: "4px 12px", borderRadius: "20px", fontSize: "13px", color: "#F5F5F5" }}>.txt</span>
                  <span style={{ background: "#2A2A2A", padding: "4px 12px", borderRadius: "20px", fontSize: "13px", color: "#F5F5F5" }}>.docx</span>
                  <span style={{ background: "#2A2A2A", padding: "4px 12px", borderRadius: "20px", fontSize: "13px", color: "#F5F5F5" }}>.md</span>
                  <span style={{ background: "#2A2A2A", padding: "4px 12px", borderRadius: "20px", fontSize: "13px", color: "#F5F5F5" }}>.rtf</span>
                </div>
                <p style={{ margin: 0, fontSize: "12px", color: "#8A8A8A" }}>
                  Import files open in edit mode — review before saving
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

  const smallButtonStyle = {
    width: "32px",
    height: "32px",
    borderRadius: "6px",
    border: "1px solid #2A2A2A",
    background: "#0F0F0F",
    cursor: "pointer",
    color: "#F5F5F5"
  };

  // ==================== ONBOARDING MODAL ====================
  const OnboardingModal = () => (
  <div style={{
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: "rgba(0,0,0,0.85)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2000,
    backdropFilter: "blur(4px)"
  }}>
    <div style={{
      background: "#1A1A1A",
      borderRadius: "32px",
      padding: isMobile ? "24px" : "32px",
      maxWidth: isMobile ? "90%" : "560px",
      width: "100%",
      maxHeight: "85vh",
      overflowY: "auto",
      boxShadow: "0 25px 50px rgba(0,0,0,0.5)",
      border: "1px solid rgba(184, 134, 11, 0.2)",
      position: "relative"
    }}>
      
      {/* Close Button - Top Right */}
      <button
        onClick={closeOnboarding}
        style={{
          position: "absolute",
          top: "16px",
          right: "16px",
          background: "none",
          border: "none",
          fontSize: "20px",
          cursor: "pointer",
          color: "#8A8A8A",
          padding: "8px",
          borderRadius: "8px",
          transition: "all 0.2s"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = "#B8860B";
          e.currentTarget.style.background = "rgba(184, 134, 11, 0.1)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = "#8A8A8A";
          e.currentTarget.style.background = "none";
        }}
      >
        ✕
      </button>
      
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: "24px" }}>
        <div style={{
  display: "flex",
  justifyContent: "center",
  marginBottom: "1px"
}}>
  <img src={logo} alt="Logo" style={{ width: "120px", height: "100px", objectFit: "contain" }} />
</div>
        <h2 style={{
          margin: 0,
          fontSize: "30px",
          fontWeight: "600",
          color: "#F5F5F5",
          letterSpacing: "-0.3px"
        }}>
          Welcome to Honey's Flow
        </h2>
        <p style={{
          margin: "8px 0 0 0",
          fontSize: "15px",
          color: "#B8860B"
        }}>
          Your conversation companion
        </p>
      </div>

      {/* One-line Description */}
      <p style={{
        textAlign: "center",
        fontSize: "15px",
        color: "#F5F5F5",
        lineHeight: "1.5",
        marginBottom: "32px",
        padding: "0 8px"
      }}>
        A smart teleprompter with auto-scroll, highlighting your words as you speak.
      </p>

      {/* Feature Cards - 3 Cards */}
      <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "32px" }}>
        
        {/* Card 1 - Create Cards */}
        <div style={{
          background: "#0F0F0F",
          borderRadius: "20px",
          padding: "16px",
          border: "1px solid #2A2A2A",
          transition: "all 0.2s"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
            <span style={{ fontSize: "24px" }}>📄</span>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600", color: "#B8860B" }}>Create Cards</h3>
          </div>
          <p style={{ margin: 0, fontSize: "14px", color: "#8A8A8A", lineHeight: "1.5", paddingLeft: "36px" }}>
            Add your script with + New Card or Import files
          </p>
        </div>

        {/* Card 2 - Navigate with Ease */}
        <div style={{
          background: "#0F0F0F",
          borderRadius: "20px",
          padding: "16px",
          border: "1px solid #2A2A2A"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
            <span style={{ fontSize: "24px" }}>🎮</span>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600", color: "#B8860B" }}>Navigate with Ease</h3>
          </div>
          <p style={{ margin: 0, fontSize: "14px", color: "#8A8A8A", lineHeight: "1.5", paddingLeft: "36px" }}>
            Play/Pause (Space) • Jump sentences (↑↓) • Switch cards (←→) • Swipe on mobile
          </p>
        </div>

        {/* Card 3 - Customize Your Flow */}
        <div style={{
          background: "#0F0F0F",
          borderRadius: "20px",
          padding: "16px",
          border: "1px solid #2A2A2A"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
            <span style={{ fontSize: "24px" }}>⚙️</span>
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600", color: "#B8860B" }}>Customize Your Flow</h3>
          </div>
          <p style={{ margin: 0, fontSize: "14px", color: "#8A8A8A", lineHeight: "1.5", paddingLeft: "36px" }}>
            Adjust speed, toggle auto-advance, and see reading time
          </p>
        </div>
      </div>

      {/* Don't Show Again Checkbox */}
      <div style={{ textAlign: "center", marginBottom: "20px" }}>
        <label style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          cursor: "pointer"
        }}>
          <input
            type="checkbox"
            checked={dontShowAgain}
            onChange={(e) => setDontShowAgain(e.target.checked)}
            style={{
              width: "16px",
              height: "16px",
              cursor: "pointer",
              accentColor: "#B8860B"
            }}
          />
          <span style={{ fontSize: "13px", color: "#8A8A8A" }}>Don't show this again</span>
        </label>
      </div>
      
      {/* Get Started Button */}
      <button
        onClick={closeOnboarding}
        style={{
          width: "100%",
          padding: "14px",
          background: "#B8860B",
          color: "#0F0F0F",
          border: "none",
          borderRadius: "40px",
          fontSize: "16px",
          fontWeight: "600",
          cursor: "pointer",
          transition: "all 0.2s ease"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "scale(1.02)";
          e.currentTarget.style.boxShadow = "0 0 16px rgba(184, 134, 11, 0.4)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "scale(1)";
          e.currentTarget.style.boxShadow = "none";
        }}
      >
        Get Started
      </button>
    </div>
  </div>
);

  // ==================== LOGIN SCREEN ====================
  if (!session) {
    return (
      <div style={{
        height: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: "#0F0F0F",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      }}>
        <div style={{
          textAlign: "center",
          maxWidth: "400px",
          width: "90%"
        }}>
          <div style={{ marginBottom: "1px" }}>
            <img 
              src={logo} 
              alt="Honey's Flow Logo" 
              style={{
                width: "240px",
                height: "180px",
                objectFit: "contain",
                display: "block",
                margin: "0 auto"
              }}
            />
          </div>
          
          <h1 style={{
            margin: "0 0 14px 0",
            fontSize: "42px",
            fontWeight: "600",
            color: "#F5F5F5",
            letterSpacing: "-0.5px"
          }}>
            Honey's Flow
          </h1>
          
          <p style={{
            margin: "0 0 48px 0",
            fontSize: "18px",
            color: "#B8860B",
            fontWeight: "400"
          }}>
            Your words, your flow.
          </p>
          
          <div style={{
            display: "flex",
            flexDirection: "column",
            gap: "16px"
          }}>
            <button
              onClick={loginAsGuest}
              style={{
                width: "100%",
                padding: "12px 24px",
                fontSize: "16px",
                fontWeight: "500",
                background: "transparent",
                border: "1px solid #B8860B",
                borderRadius: "40px",
                color: "#B8860B",
                cursor: "pointer",
                transition: "all 0.2s ease",
                fontFamily: "inherit"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(184, 134, 11, 0.1)";
                e.currentTarget.style.boxShadow = "0 0 12px rgba(184, 134, 11, 0.3)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.boxShadow = "none";
              }}
            >
              Continue as Guest
            </button>
            
            <button
              onClick={loginWithGoogle}
              style={{
                width: "100%",
                padding: "12px 24px",
                fontSize: "16px",
                fontWeight: "500",
                background: "#B8860B",
                border: "none",
                borderRadius: "40px",
                color: "#0F0F0F",
                cursor: "pointer",
                transition: "all 0.2s ease",
                fontFamily: "inherit",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "12px"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "scale(1.02)";
                e.currentTarget.style.boxShadow = "0 0 16px rgba(184, 134, 11, 0.4)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "scale(1)";
                e.currentTarget.style.boxShadow = "none";
              }}
            >
              <span style={{
                fontSize: "18px",
                fontWeight: "600",
                background: "#0F0F0F",
                color: "#B8860B",
                width: "28px",
                height: "28px",
                borderRadius: "50%",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center"
              }}>
                G
              </span>
              Continue with Google
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== MAIN APP ====================
  const controlButtonStyle = {
    width: "36px",
    height: "36px",
    borderRadius: "18px",
    border: "1px solid #2A2A2A",
    background: "#1A1A1A",
    cursor: "pointer",
    fontSize: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    color: "#F5F5F5"
  };

  return (
    <>
      {showOnboarding && <OnboardingModal />}
      
      <div style={{ display: "flex", height: "100vh", overflow: "hidden", background: "#0F0F0F" }}>
        
        {/* SIDEBAR - Only show on desktop */}
        {!isMobile && (
          <div
            style={{
              width: isSidebarOpen ? sidebarWidth : 0,
              minWidth: isSidebarOpen ? sidebarWidth : 0,
              borderRight: isSidebarOpen ? "1px solid #2A2A2A" : "none",
              background: "#1A1A1A",
              display: "flex",
              flexDirection: "column",
              position: "relative",
              overflowY: "auto",
              flexShrink: 0,
              transition: "width 0.2s ease"
            }}
          >
            {isSidebarOpen && (
              <div style={{ padding: "16px" }}>
                {/* Header with Logo + Text */}
                <div style={{ 
                  display: "flex", 
                  alignItems: "center", 
                  gap: "0.5px", 
                  marginBottom: "20px" 
                }}>
                  <img 
                    src={logo} 
                    alt="Logo" 
                    style={{ 
                      width: "60px", 
                      height: "60px", 
                      objectFit: "contain" 
                    }} 
                  />
                  <h2 style={{ 
                    margin: 0, 
                    fontSize: "16px", 
                    color: "#F5F5F5",
                    fontWeight: "600"
                  }}>
                    Honey's Flow
                  </h2>
                  <div style={{ flex: 1 }} />
                  <button
                    onClick={() => setIsSidebarOpen(false)}
                    style={{
                      background: "none",
                      border: "none",
                      fontSize: "18px",
                      cursor: "pointer",
                      color: "#8A8A8A",
                      padding: "4px"
                    }}
                  >
                    ✕
                  </button>
                </div>
                
                {/* SEARCH BAR */}
                <div style={{ position: "relative", marginBottom: "16px" }}>
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="🔍 Search cards... (Ctrl+K)"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      border: "1px solid #2A2A2A",
                      borderRadius: "8px",
                      fontSize: "13px",
                      boxSizing: "border-box",
                      outline: "none",
                      background: "#0F0F0F",
                      color: "#F5F5F5"
                    }}
                    onFocus={() => searchQuery.trim() && setShowSearchResults(true)}
                    onBlur={() => setTimeout(() => setShowSearchResults(false), 200)}
                  />
                  
                  {showSearchResults && searchResults.length > 0 && (
                    <div style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      right: 0,
                      background: "#1A1A1A",
                      border: "1px solid #2A2A2A",
                      borderRadius: "8px",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
                      zIndex: 100,
                      maxHeight: "200px",
                      overflowY: "auto",
                      marginTop: "4px"
                    }}>
                      {searchResults.map(card => (
                        <div
                          key={card.id}
                          onClick={() => handleSearchSelect(card)}
                          style={{
                            padding: "10px 12px",
                            cursor: "pointer",
                            borderBottom: "1px solid #2A2A2A",
                            fontSize: "13px",
                            color: "#F5F5F5"
                          }}
                          onMouseEnter={(e) => e.target.style.background = "#2A2A2A"}
                          onMouseLeave={(e) => e.target.style.background = "#1A1A1A"}
                        >
                          {card.title}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                
                {/* Buttons Row */}
                <div style={{ display: "flex", gap: "8px", marginBottom: "20px" }}>
                  <button
                    onClick={() => {
                      setShowForm(true);
                      setIsEditing(false);
                      setEditTitle("");
                      setEditContent("");
                      setEditingCardId(null);
                    }}
                    style={{
                      flex: 1,
                      padding: "10px",
                      background: "#B8860B",
                      color: "#0F0F0F",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: "500"
                    }}
                  >
                    + New Card
                  </button>
                  
                  <button
                    onClick={() => fileInputRef.current.click()}
                    style={{
                      padding: "10px 12px",
                      background: "#2A2A2A",
                      border: "1px solid #B8860B",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontSize: "14px",
                      color: "#F5F5F5"
                    }}
                    title="Import file (.txt, .docx, .md, .rtf)"
                  >
                    📄 Import
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.docx,.md,.rtf"
                    onChange={handleFileImport}
                    style={{ display: "none" }}
                  />
                </div>
                
                <h4 style={{ margin: "0 0 12px 0", fontSize: "13px", color: "#B8860B" }}>Your Cards</h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginBottom: "20px" }}>
                  {isLoading && cards.length === 0 ? (
                    <p style={{ color: "#8A8A8A", fontSize: "13px", textAlign: "center", padding: "20px" }}>Loading...</p>
                  ) : (
                    cards.map((card) => (
                      <div
                        key={card.id}
                        draggable={true}
                        onDragStart={(e) => handleDragStart(e, card.id)}
                        onDragOver={(e) => handleDragOver(e, card.id)}
                        onDragLeave={handleDragLeave}
                        onDrop={(e) => handleDrop(e, card.id)}
                        onDragEnd={handleDragEnd}
                        style={{
                          cursor: "grab",
                          fontWeight: selectedCard?.id === card.id ? "600" : "400",
                          background: dragOverCardId === card.id 
                            ? "#2A2A2A" 
                            : (selectedCard?.id === card.id ? "#2A2A2A" : "transparent"),
                          padding: "10px 12px",
                          borderRadius: "8px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "8px",
                          transition: "background 0.2s ease",
                          border: dragOverCardId === card.id ? "1px dashed #B8860B" : "1px solid transparent",
                          opacity: draggedCardId === card.id ? 0.4 : 1,
                          color: "#F5F5F5"
                        }}
                      >
                        <span 
                          onClick={() => {
                            resetAutoAdvanceTimer();
                            setSelectedCard(card);
                          }} 
                          style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", cursor: "pointer" }}
                        >
                          <span style={{ fontSize: "12px", color: "#8A8A8A", marginRight: "8px" }}>⋮⋮</span>
                          {card.title}
                        </span>
                        <div style={{ display: "flex", gap: "4px", flexShrink: 0 }}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              startEditCard(card);
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              cursor: "pointer",
                              fontSize: "12px",
                              color: "#B8860B",
                              padding: "4px"
                            }}
                          >
                            ✎
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteCard(card.id);
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              cursor: "pointer",
                              fontSize: "12px",
                              color: "#F44336",
                              padding: "4px"
                            }}
                          >
                            🗑
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                  {!isLoading && cards.length === 0 && (
                    <p style={{ color: "#8A8A8A", fontSize: "13px", textAlign: "center", padding: "20px" }}>
                      No cards yet. Click "+ New Card" to create one!
                    </p>
                  )}
                </div>
                
                <button
                  onClick={logout}
                  style={{
                    width: "100%",
                    padding: "8px",
                    background: "#2A2A2A",
                    border: "1px solid #B8860B",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "13px",
                    color: "#F5F5F5"
                  }}
                >
                  Logout
                </button>
              </div>
            )}
            
            {isSidebarOpen && (
              <div
                onMouseDown={() => setIsResizing(true)}
                style={{
                  position: "absolute",
                  right: 0,
                  top: 0,
                  width: "5px",
                  height: "100%",
                  cursor: "col-resize",
                  background: "transparent",
                  zIndex: 10
                }}
              />
            )}
          </div>
        )}
        
        {/* MOBILE DRAWER */}
        {isMobile && (
          <>
            {isDrawerOpen && (
              <div
                style={{
                  position: "fixed",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  background: "rgba(0,0,0,0.7)",
                  zIndex: 1000
                }}
                onClick={() => setIsDrawerOpen(false)}
              />
            )}
            <div
              ref={drawerRef}
              style={{
                position: "fixed",
                top: 0,
                left: isDrawerOpen ? 0 : "-280px",
                width: "280px",
                height: "100vh",
                background: "#1A1A1A",
                zIndex: 1001,
                transition: "left 0.3s ease",
                boxShadow: "2px 0 10px rgba(0,0,0,0.4)",
                overflowY: "auto"
              }}
            >
              <div style={{ padding: "16px" }}>
                {/* Header with Logo + Text */}
                <div style={{ 
                  display: "flex", 
                  alignItems: "center", 
                  gap: "0.5px", 
                  marginBottom: "20px" 
                }}>
                  <img 
                    src={logo} 
                    alt="Logo" 
                    style={{ 
                      width: "80px", 
                      height: "80px", 
                      objectFit: "contain" 
                    }} 
                  />
                  <h2 style={{ 
                    margin: 0, 
                    fontSize: "20px", 
                    color: "#F5F5F5",
                    fontWeight: "600"
                  }}>
                    Honey's Flow
                  </h2>
                  <div style={{ flex: 1 }} />
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    style={{
                      background: "none",
                      border: "none",
                      fontSize: "18px",
                      cursor: "pointer",
                      color: "#8A8A8A",
                      padding: "4px"
                    }}
                  >
                    ✕
                  </button>
                </div>
                
                {/* SEARCH BAR */}
                <div style={{ position: "relative", marginBottom: "16px" }}>
                  <input
                    type="text"
                    placeholder="🔍 Search cards..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      border: "1px solid #2A2A2A",
                      borderRadius: "8px",
                      fontSize: "13px",
                      boxSizing: "border-box",
                      outline: "none",
                      background: "#0F0F0F",
                      color: "#F5F5F5"
                    }}
                    onFocus={() => searchQuery.trim() && setShowSearchResults(true)}
                    onBlur={() => setTimeout(() => setShowSearchResults(false), 200)}
                  />
                  
                  {showSearchResults && searchResults.length > 0 && (
                    <div style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      right: 0,
                      background: "#1A1A1A",
                      border: "1px solid #2A2A2A",
                      borderRadius: "8px",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
                      zIndex: 100,
                      maxHeight: "200px",
                      overflowY: "auto",
                      marginTop: "4px"
                    }}>
                      {searchResults.map(card => (
                        <div
                          key={card.id}
                          onClick={() => handleSearchSelect(card)}
                          style={{
                            padding: "10px 12px",
                            cursor: "pointer",
                            borderBottom: "1px solid #2A2A2A",
                            fontSize: "13px",
                            color: "#F5F5F5"
                          }}
                          onMouseEnter={(e) => e.target.style.background = "#2A2A2A"}
                          onMouseLeave={(e) => e.target.style.background = "#1A1A1A"}
                        >
                          {card.title}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                
                {/* Buttons Row */}
                <div style={{ display: "flex", gap: "8px", marginBottom: "20px" }}>
                  <button
                    onClick={() => {
                      setShowForm(true);
                      setIsEditing(false);
                      setEditTitle("");
                      setEditContent("");
                      setEditingCardId(null);
                      setIsDrawerOpen(false);
                    }}
                    style={{
                      flex: 1,
                      padding: "10px",
                      background: "#B8860B",
                      color: "#0F0F0F",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: "500"
                    }}
                  >
                    + New Card
                  </button>
                  
                  <button
                    onClick={() => fileInputRef.current.click()}
                    style={{
                      padding: "10px 12px",
                      background: "#2A2A2A",
                      border: "1px solid #B8860B",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontSize: "14px",
                      color: "#F5F5F5"
                    }}
                  >
                    📄 Import
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.docx,.md,.rtf"
                    onChange={handleFileImport}
                    style={{ display: "none" }}
                  />
                </div>
                
                <h4 style={{ margin: "0 0 12px 0", fontSize: "13px", color: "#B8860B" }}>Your Cards</h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginBottom: "20px" }}>
                  {isLoading && cards.length === 0 ? (
                    <p style={{ color: "#8A8A8A", fontSize: "13px", textAlign: "center", padding: "20px" }}>Loading...</p>
                  ) : (
                    cards.map((card) => (
                      <div
                        key={card.id}
                        style={{
                          cursor: "pointer",
                          fontWeight: selectedCard?.id === card.id ? "600" : "400",
                          background: selectedCard?.id === card.id ? "#2A2A2A" : "transparent",
                          padding: "10px 12px",
                          borderRadius: "8px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "8px",
                          color: "#F5F5F5"
                        }}
                      >
                        <span 
                          onClick={() => {
                            resetAutoAdvanceTimer();
                            setSelectedCard(card);
                            setIsDrawerOpen(false);
                          }} 
                          style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}
                        >
                          {card.title}
                        </span>
                        <div style={{ display: "flex", gap: "4px", flexShrink: 0 }}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              startEditCard(card);
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              cursor: "pointer",
                              fontSize: "12px",
                              color: "#B8860B",
                              padding: "4px"
                            }}
                          >
                            ✎
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteCard(card.id);
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              cursor: "pointer",
                              fontSize: "12px",
                              color: "#F44336",
                              padding: "4px"
                            }}
                          >
                            🗑
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                  {!isLoading && cards.length === 0 && (
                    <p style={{ color: "#8A8A8A", fontSize: "13px", textAlign: "center", padding: "20px" }}>
                      No cards yet. Click "+ New Card" to create one!
                    </p>
                  )}
                </div>
                
                <button
                  onClick={logout}
                  style={{
                    width: "100%",
                    padding: "8px",
                    background: "#2A2A2A",
                    border: "1px solid #B8860B",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "13px",
                    color: "#F5F5F5"
                  }}
                >
                  Logout
                </button>
              </div>
            </div>
          </>
        )}
        
        {/* MAIN CONTENT */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
          
          {/* TOP BAR */}
          <div style={{
            height: "56px",
            borderBottom: "1px solid #2A2A2A",
            background: "#1A1A1A",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 16px",
            flexShrink: 0
          }}>
            <button
              ref={drawerButtonRef}
              onClick={() => isMobile ? setIsDrawerOpen(!isDrawerOpen) : setIsSidebarOpen(!isSidebarOpen)}
              style={{
                background: "none",
                border: "none",
                fontSize: "20px",
                cursor: "pointer",
                padding: "8px",
                color: "#F5F5F5"
              }}
            >
              {isMobile ? "☰" : (isSidebarOpen ? "◀" : "☰")}
            </button>
            
            <div style={{ textAlign: "center" }}>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "500", color: "#F5F5F5" }}>
                {selectedCard ? selectedCard.title : "No card selected"}
              </h3>
              {cardCompleted && (
                <span style={{ fontSize: "10px", color: "#4CAF50" }}>✓ Completed</span>
              )}
            </div>
            
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <button
                onClick={toggleFullscreen}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "20px",
                  cursor: "pointer",
                  padding: "8px",
                  color: "#F5F5F5"
                }}
                title={isFullscreen ? "Exit fullscreen (Esc or F11)" : "Enter fullscreen (F11)"}
              >
                {isFullscreen ? "🗗" : "⛶"}
              </button>
              <button
                ref={settingsButtonRef}
                onClick={() => setShowSettings(!showSettings)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "20px",
                  cursor: "pointer",
                  padding: "8px",
                  color: "#F5F5F5"
                }}
              >
                ⚙
              </button>
            </div>
          </div>
          
          {/* CREATE/EDIT FORM */}
          {(showForm || isEditing) && (
            <div style={{
              padding: "16px",
              borderBottom: "1px solid #2A2A2A",
              background: "#1A1A1A",
              flexShrink: 0
            }}>
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Card title"
                autoFocus
                style={{
                  width: "100%",
                  padding: "10px",
                  marginBottom: "12px",
                  border: "1px solid #2A2A2A",
                  borderRadius: "8px",
                  fontSize: "14px",
                  boxSizing: "border-box",
                  background: "#0F0F0F",
                  color: "#F5F5F5"
                }}
              />
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                placeholder="Write your script here..."
                style={{
                  width: "100%",
                  height: "120px",
                  padding: "10px",
                  marginBottom: "12px",
                  border: "1px solid #2A2A2A",
                  borderRadius: "8px",
                  fontSize: "14px",
                  fontFamily: "inherit",
                  resize: "vertical",
                  boxSizing: "border-box",
                  background: "#0F0F0F",
                  color: "#F5F5F5"
                }}
              />
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  onClick={isEditing ? updateCard : createCard}
                  disabled={isLoading}
                  style={{
                    padding: "8px 16px",
                    background: "#B8860B",
                    color: "#0F0F0F",
                    border: "none",
                    borderRadius: "6px",
                    cursor: isLoading ? "default" : "pointer",
                    opacity: isLoading ? 0.6 : 1
                  }}
                >
                  {isEditing ? "Update" : "Save"}
                </button>
                <button
                  onClick={cancelForm}
                  style={{
                    padding: "8px 16px",
                    background: "#2A2A2A",
                    border: "1px solid #B8860B",
                    borderRadius: "6px",
                    cursor: "pointer",
                    color: "#F5F5F5"
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          
          {/* SETTINGS PANEL */}
{showSettings && (
  <SettingsPanel
    speed={speed}
    manualSpeedInput={manualSpeedInput}
    autoAdvanceEnabled={autoAdvanceEnabled}
    autoStartEnabled={autoStartEnabled}
    isMobile={isMobile}
    onSpeedChange={updateSpeed}
    onManualSpeedChange={handleManualSpeedChange}
    onAutoAdvanceChange={setAutoAdvanceEnabled}
    onAutoStartChange={setAutoStartEnabled}
    onClose={() => setShowSettings(false)}
  />
)}
          
          {/* TELEPROMPTER */}
          <div
            ref={scrollContainerRef}
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "24px 20px",
              background: "#0F0F0F",
              cursor: isMobile ? "pointer" : "default"
            }}
            onClick={handleTeleprompterTap}
          >
            <div style={{
              maxWidth: "800px",
              margin: "0 auto",
              fontSize: "clamp(18px, 2vw, 28px)",
              lineHeight: "1.6",
              fontWeight: "400",
              color: "#F5F5F5"
            }}>
              {sentences.map((sentence, sentenceIdx) => (
                <div
                  key={sentenceIdx}
                  style={{
                    marginBottom: "20px",
                    padding: "4px 8px",
                    borderRadius: "8px",
                    backgroundColor: sentenceIdx === currentSentenceIndex ? "rgba(184, 134, 11, 0.05)" : "transparent"
                  }}
                >
                  {words
                    .filter(w => w.sentenceIndex === sentenceIdx)
                    .map((word) => {
                      const globalIndex = word.globalIndex;
                      const isCurrentWord = globalIndex === currentWordIndex;
                      return (
                        <span
                          key={globalIndex}
                          ref={(el) => (wordRefs.current[globalIndex] = el)}
                          onClick={() => handleWordClick(globalIndex)}
                          style={{
                            display: "inline-block",
                            backgroundColor: isCurrentWord ? "rgba(184, 134, 11, 0.2)" : "transparent",
                            color: isCurrentWord ? "#B8860B" : "#F5F5F5",
                            padding: "2px 2px",
                            borderRadius: "4px",
                            cursor: isPlaying ? "default" : "pointer",
                            transition: "background-color 0.1s ease"
                          }}
                        >
                          {word.text}
                        </span>
                      );
                    })}
                </div>
              ))}
              {sentences.length === 0 && selectedCard && (
                <div style={{ textAlign: "center", color: "#8A8A8A", padding: "60px 20px" }}>
                  <p>No content yet. Edit this card to add your script.</p>
                </div>
              )}
              {!selectedCard && cards.length === 0 && !isLoading && (
                <div style={{ textAlign: "center", color: "#8A8A8A", padding: "60px 20px" }}>
                  <p>No cards yet. Click "+ New Card" to create your first script!</p>
                </div>
              )}
            </div>
          </div>
          
          {/* CONTROLS */}
          <div style={{
            minHeight: "64px",
            borderTop: "1px solid #2A2A2A",
            background: "#1A1A1A",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: "12px",
            padding: "8px 16px",
            flexShrink: 0,
            flexWrap: "wrap"
          }}>
            <button onClick={goToPreviousSentence} style={controlButtonStyle} title="Previous sentence (↑)">
              ⏮
            </button>
            
            <button
              onClick={handlePlayPause}
              style={{
                ...controlButtonStyle,
                width: "44px",
                height: "44px",
                borderRadius: "22px",
                background: isPlaying ? "#2A2A2A" : "#B8860B",
                color: isPlaying ? "#F5F5F5" : "#0F0F0F",
                border: isPlaying ? "1px solid #B8860B" : "none",
                fontSize: "18px"
              }}
            >
              {isPlaying ? "⏸" : "▶"}
            </button>
            
            <button onClick={goToNextSentence} style={controlButtonStyle} title="Next sentence (↓)">
              ⏭
            </button>
            
            <div style={{ width: "1px", height: "24px", background: "#2A2A2A", margin: "0 8px" }} />
            
            <button onClick={() => updateSpeed(speed - 0.1)} style={controlButtonStyle} title="Decrease speed (-)">
              −
            </button>
            <span style={{ minWidth: "45px", textAlign: "center", fontSize: "14px", fontWeight: "500", color: "#F5F5F5" }}>
              {speed.toFixed(2)}x
            </span>
            <button onClick={() => updateSpeed(speed + 0.1)} style={controlButtonStyle} title="Increase speed (+)">
              +
            </button>
            
            <div style={{ width: "1px", height: "24px", background: "#2A2A2A", margin: "0 8px" }} />
            
            <span style={{
              display: "flex",
              alignItems: "center",
              gap: "4px",
              fontSize: "13px",
              color: "#8A8A8A",
              background: "#0F0F0F",
              padding: "6px 12px",
              borderRadius: "20px"
            }}>
              <span>⏱️</span>
              {readingTime === 0 ? "<1 min" : `${readingTime} min`}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

export default App;