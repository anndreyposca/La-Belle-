import React, { useState } from 'react';
import './App.css';
import ProductCatalog from './ProductCatalog';

function App() {
  const [selectedProduct, setSelectedProduct] = useState(null);

  return (
    <div className="container">
      <header className="topnav">
        <div className="logo-container">
          <h1 className="logo">La Belle</h1>
          <div className="logo-underline"></div>
          <span className="logo-subtitle">Cosméticos</span>
        </div>
        <div className="owner-name">
          Rosana Posca de Souza
        </div>
      </header>

      <ProductCatalog
        selectedProduct={selectedProduct}
        setSelectedProduct={setSelectedProduct}
      />
    </div>
  );
}

export default App;
