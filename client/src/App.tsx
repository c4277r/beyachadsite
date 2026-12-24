import React, { useEffect, useState } from 'react';
import Home from './pages/HomePage';
import AdminPage from './pages/AdminPage';
import { KESHER_PAYMENT_URL } from './lib/payment';

type Page = 'home' | 'admin';

const App: React.FC = () => {
  const getPageFromLocation = (): Page => {
    if (window.location.hash === '#admin') return 'admin';
    return 'home';
  };
  const [currentPage, setCurrentPage] = useState<Page>(getPageFromLocation);

  useEffect(() => {
    const handleLocationChange = () => {
      if (window.location.hash === '#donate') {
        window.location.replace(KESHER_PAYMENT_URL);
        return;
      }
      setCurrentPage(getPageFromLocation());
    };

    handleLocationChange();
    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  return (
    <>
      {currentPage === 'home' && <Home />}
      {currentPage === 'admin' && <AdminPage />}
    </>
  );
};

export default App;