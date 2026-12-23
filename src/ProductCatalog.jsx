import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import './ProductCatalog.css';

const supabaseUrl = 'https://vprvhgfpsrdoucvcesdt.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZwcnZoZ2Zwc3Jkb3VjdmNlc2R0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mzg2OTU2NzgsImV4cCI6MjA1NDI3MTY3OH0.50ZsgBvVACQCM6Hapjc_bPhBjRK_RK_x-ihE5bZhIGM';
const supabase = createClient(supabaseUrl, supabaseKey);

function ProductCatalog({ selectedProduct, setSelectedProduct }) {
  const [products, setProducts] = useState([]);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [imagens, setImagens] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Fotos selecionadas para envio no WhatsApp
  const [selectedShareImages, setSelectedShareImages] = useState([]);

  // Estados de edição
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editNome, setEditNome] = useState('');
  const [editDescricao, setEditDescricao] = useState('');
  const [editImagens, setEditImagens] = useState([]);
  const [removedEditImagens, setRemovedEditImagens] = useState([]);
  const [newEditImagens, setNewEditImagens] = useState([]);

  // Estados de controle
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  useEffect(() => {
    carregarProdutos();
  }, []);

  // Sempre que abrir um produto, marca todas as fotos por padrão
  useEffect(() => {
    if (selectedProduct && Array.isArray(selectedProduct.imagens_url)) {
      setSelectedShareImages([...selectedProduct.imagens_url]);
    } else {
      setSelectedShareImages([]);
    }
  }, [selectedProduct]);

  async function carregarProdutos() {
    const { data, error } = await supabase
      .from('produtos')
      .select('*')
      .order('id', { ascending: false });

    if (error) {
      console.error('Erro ao carregar produtos:', error);
    } else {
      setProducts(data || []);
    }
  }

  function extrairCaminhoStorage(url) {
    try {
      const marcador = '/storage/v1/object/public/imagens/';
      const indice = url.indexOf(marcador);
      if (indice !== -1) {
        return decodeURIComponent(url.substring(indice + marcador.length));
      }
      return null;
    } catch {
      return null;
    }
  }

  async function apagarImagensDoStorage(urls) {
    const caminhos = urls.map(extrairCaminhoStorage).filter(Boolean);
    if (caminhos.length > 0) {
      const { error } = await supabase.storage.from('imagens').remove(caminhos);
      if (error) {
        console.error('Aviso ao remover imagens antigas do Storage:', error);
      }
    }
  }

  async function adicionarProduto(nomeProd, descProd, arquivosImagens) {
    setIsSaving(true);
    try {
      const imageUrls = [];
      for (const imagem of arquivosImagens) {
        const nomeLimpo = imagem.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const nomeArquivo = `produtos/${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${nomeLimpo}`;
        const { data: imagemData, error: uploadError } = await supabase.storage
          .from('imagens')
          .upload(nomeArquivo, imagem);

        if (uploadError) {
          console.error('Erro ao fazer upload da imagem:', uploadError);
          alert('Erro ao enviar a imagem. Tente novamente.');
          return;
        }

        const { data: urlData } = supabase.storage
          .from('imagens')
          .getPublicUrl(imagemData.path);

        imageUrls.push(urlData.publicUrl);
      }

      const { error: dbError } = await supabase
        .from('produtos')
        .insert([{ nome: nomeProd, preco: 0, descricao: descProd, imagens_url: imageUrls }]);

      if (dbError) {
        console.error('Erro ao salvar produto:', dbError);
        alert('Erro ao salvar o produto. Tente novamente.');
      } else {
        await carregarProdutos();
        closeModal();
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmDelete(productId) {
    setIsSaving(true);
    try {
      if (selectedProduct && Array.isArray(selectedProduct.imagens_url)) {
        await apagarImagensDoStorage(selectedProduct.imagens_url);
      }

      const { error } = await supabase
        .from('produtos')
        .delete()
        .match({ id: productId });

      if (error) {
        console.error('Erro ao excluir produto:', error);
        alert('Erro ao excluir o produto. Tente novamente.');
      } else {
        await carregarProdutos();
        setSelectedProduct(null);
      }
      setShowConfirmation(false);
    } finally {
      setIsSaving(false);
    }
  }

  const editProduct = (product) => {
    setEditNome(product.nome || '');
    setEditDescricao(product.descricao || '');
    setEditImagens(Array.isArray(product.imagens_url) ? [...product.imagens_url] : []);
    setRemovedEditImagens([]);
    setNewEditImagens([]);
    setIsEditModalOpen(true);
  };

  async function handleEditSubmit(productId) {
    if (!productId) return;
    if (!editNome.trim()) {
      alert('O nome do produto não pode ficar vazio.');
      return;
    }

    setIsSaving(true);
    try {
      const novasUrls = [];
      for (const arquivo of newEditImagens) {
        const nomeLimpo = arquivo.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const nomeArquivo = `produtos/${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${nomeLimpo}`;
        const { data: imagemData, error: uploadError } = await supabase.storage
          .from('imagens')
          .upload(nomeArquivo, arquivo);

        if (uploadError) {
          console.error('Erro ao fazer upload da imagem:', uploadError);
          alert('Erro ao enviar a nova imagem. Tente novamente.');
          return;
        }

        const { data: urlData } = supabase.storage
          .from('imagens')
          .getPublicUrl(imagemData.path);

        novasUrls.push(urlData.publicUrl);
      }

      const imagensFinais = [...editImagens, ...novasUrls];

      const updates = {
        nome: editNome,
        descricao: editDescricao,
        imagens_url: imagensFinais,
      };

      const { error } = await supabase
        .from('produtos')
        .update(updates)
        .match({ id: productId });

      if (error) {
        console.error('Erro ao atualizar produto:', error);
        alert('Erro ao atualizar o produto. Tente novamente.');
      } else {
        if (removedEditImagens.length > 0) {
          await apagarImagensDoStorage(removedEditImagens);
        }

        await carregarProdutos();
        setIsEditModalOpen(false);
        setSelectedProduct({
          ...selectedProduct,
          nome: editNome,
          descricao: editDescricao,
          imagens_url: imagensFinais,
        });
      }
    } finally {
      setIsSaving(false);
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nome.trim() || imagens.length === 0) {
      alert('Por favor, preencha o nome e adicione pelo menos uma imagem.');
      return;
    }
    await adicionarProduto(nome, descricao, imagens);
  };

  const openModal = () => setIsModalOpen(true);

  const closeModal = () => {
    setIsModalOpen(false);
    setNome('');
    setDescricao('');
    setImagens([]);
  };

  const truncateDescription = (description, maxLength) => {
    if (!description) return '';
    return description.length > maxLength
      ? description.substring(0, maxLength) + '...'
      : description;
  };

  // Marca ou desmarca uma foto individual para envio
  const toggleShareImage = (imageUrl) => {
    setSelectedShareImages((prev) =>
      prev.includes(imageUrl)
        ? prev.filter((url) => url !== imageUrl)
        : [...prev, imageUrl]
    );
  };

  // Alterna entre selecionar todas ou desmarcar todas
  const toggleAllShareImages = () => {
    const todas = Array.isArray(selectedProduct?.imagens_url)
      ? selectedProduct.imagens_url
      : [];
    if (selectedShareImages.length === todas.length) {
      setSelectedShareImages([]);
    } else {
      setSelectedShareImages([...todas]);
    }
  };

  // Compartilha APENAS as imagens selecionadas + nome e descrição
  const shareOnWhatsApp = async () => {
    if (!selectedProduct) return;

    const textoMensagem = selectedProduct.descricao
      ? `*${selectedProduct.nome}*\n\n${selectedProduct.descricao}`
      : `*${selectedProduct.nome}*`;

    const urlsSelecionadas = selectedShareImages;

    setIsSharing(true);
    try {
      if (navigator.share && urlsSelecionadas.length > 0) {
        const arquivos = [];
        for (let i = 0; i < urlsSelecionadas.length; i++) {
          const response = await fetch(urlsSelecionadas[i]);
          const blob = await response.blob();
          const extensao = blob.type.split('/')[1] || 'jpg';
          const file = new File([blob], `produto_${i + 1}.${extensao}`, {
            type: blob.type || 'image/jpeg',
          });
          arquivos.push(file);
        }

        if (navigator.canShare && navigator.canShare({ files: arquivos })) {
          await navigator.share({
            files: arquivos,
            title: selectedProduct.nome,
            text: textoMensagem,
          });
          return;
        }
      }

      // Plano B (computador ou quando nenhuma foto foi marcada)
      const encodedMessage = encodeURIComponent(textoMensagem);
      window.open(`https://wa.me/?text=${encodedMessage}`, '_blank');
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Erro ao compartilhar:', err);
        const encodedMessage = encodeURIComponent(textoMensagem);
        window.open(`https://wa.me/?text=${encodedMessage}`, '_blank');
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    setImagens((prev) => [...prev, ...files]);
  };

  const removeImage = (index) => {
    setImagens((prev) => prev.filter((_, i) => i !== index));
  };

  const handleEditImageChange = (e) => {
    const files = Array.from(e.target.files);
    setNewEditImagens((prev) => [...prev, ...files]);
  };

  const removeEditImage = (index) => {
    const urlRemovida = editImagens[index];
    setRemovedEditImagens((prev) => [...prev, urlRemovida]);
    setEditImagens((prev) => prev.filter((_, i) => i !== index));
  };

  const removeNewEditImage = (index) => {
    setNewEditImagens((prev) => prev.filter((_, i) => i !== index));
  };

  function removeAccents(str) {
    return (str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  const filteredProducts = products.filter((product) => {
    const search = removeAccents(searchTerm.toLowerCase());
    const name = removeAccents((product.nome || '').toLowerCase());
    return name.includes(search);
  });

  const totalFotosProduto = Array.isArray(selectedProduct?.imagens_url)
    ? selectedProduct.imagens_url.length
    : 0;

  const textoBotaoWhatsapp = () => {
    if (isSharing) return ' Preparando fotos...';
    if (totalFotosProduto === 0 || selectedShareImages.length === 0) {
      return ' Enviar só texto';
    }
    if (selectedShareImages.length === 1) {
      return ' Enviar no WhatsApp (1 foto)';
