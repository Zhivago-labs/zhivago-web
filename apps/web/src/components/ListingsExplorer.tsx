"use client";

import { useEffect, useMemo, useRef, useState, useId } from "react";
import { catalogRegion } from "@/lib/catalog-region";
import { isAgencyListing, searchText } from "@/lib/advertiser";
import { catalogFilters, listingHref, rememberCatalogCard } from "@/lib/catalog-navigation";
import Link from "next/link";
import {
  Search,
  Home,
  Building2,
  X,
  SlidersHorizontal,
  BedDouble,
  Bath,
  Car,
  Filter,
  Clock,
  MapPin,
  User,
  Building,
} from "@/components/icons";
import type { Listing, ListingType } from "@zhivago/shared";
import { AVAILABLE_AMENITIES } from "./listings/AmenitiesSelector";
import { ListingCard } from "./ListingCard";
import { ListingSkeletons } from "./feedback/ListingSkeletons";
import { ErrorState } from "./ErrorState";
import {
  addRecentSearch,
  getRecentSearches,
  getRecentlyViewedIds,
  removeRecentSearch,
} from "@/lib/recent-activity";
import { thumbnailImgProps } from "@/lib/images";
import { fetchCatalogByIds, type CatalogSearchResult } from "@/lib/catalog";
import { useRouter } from "next/navigation";
import { Pagination } from "./Pagination";
import styles from "./ListingsExplorer.module.css";

// "aluguel" = aluguel mensal; "temporada" = diária (operationType DAILY_RENT), mesma divisão da busca da home.
export type Category = "todos" | "aluguel" | "venda" | "temporada";
type SortOption = "relevance" | "newest" | "price_asc" | "price_desc";
type OwnerFilter = "todos" | "proprietario" | "imobiliaria";

// Divisível por 2, 3 e 4 — a última linha da grade fica cheia em qualquer largura de tela.
const PAGE_SIZE = 24;

const SORT_LABELS: Record<SortOption, string> = {
  relevance: "Mais relevantes",
  newest: "Mais recentes",
  price_asc: "Menor preço",
  price_desc: "Maior preço",
};

function parseAmenities(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    if (raw.startsWith("[")) return JSON.parse(raw);
    return raw.split(",").map((s) => s.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function FilterChip({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon?: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-pressed={active} className={`${styles.chip} ${active ? styles.chipActive : ""}`} onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function ListingsExplorer({
  listings,
  isAdmin = false,
  loadError = false,
  initialQuery = "",
  initialType = null,
  initialCategory = "todos",
  initialMinPrice = "",
  initialMaxPrice = "",
  showcase = false,
  loading = false,
  server = null,
  regions = null,
}: {
  listings: Listing[];
  /**
   * Busca no servidor (/imoveis): `listings` já é a página filtrada e ordenada pela API, e mudar um
   * filtro troca a URL (o servidor busca de novo). Sem isto (vitrine da imobiliária), filtra aqui.
   */
  server?: Omit<CatalogSearchResult, "listings"> | null;
  /** Regiões com anúncios (sugestões da busca) quando o catálogo não está todo no navegador. */
  regions?: { label: string; count: number }[] | null;
  isAdmin?: boolean;
  loadError?: boolean;
  // Preenchidos a partir da busca feita no hero da home (?q=&tipo=&categoria=), pra a busca
  // ali não ser só decorativa — reaproveita o mesmo motor de filtro desta página.
  initialQuery?: string;
  initialType?: ListingType | null;
  initialCategory?: Category;
  initialMinPrice?: string;
  initialMaxPrice?: string;
  showcase?: boolean;
  loading?: boolean;
}) {
  const suggestionsId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [urlReady, setUrlReady] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [searchOpen, setSearchOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);
  const blurTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeType, setActiveType] = useState<ListingType | null>(initialType);
  const [activeCategory, setActiveCategory] = useState<Category>(initialCategory);
  const [minBedrooms, setMinBedrooms] = useState<number | null>(null);
  const [minBathrooms, setMinBathrooms] = useState<number | null>(null);
  const [minParking, setMinParking] = useState<number | null>(null);
  const [minPrice, setMinPrice] = useState<string>(initialMinPrice);
  const [maxPrice, setMaxPrice] = useState<string>(initialMaxPrice);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>("todos");
  const [sortOption, setSortOption] = useState<SortOption>("relevance");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [filtersModalOpen, setFiltersModalOpen] = useState(false);
  const router = useRouter();
  const serverMode = server !== null;
  // Preço só se compara dentro de uma modalidade (venda, mês e noite não são a mesma unidade).
  const priceEnabled = activeCategory !== "todos";
  const setCategory = (next: Category) => {
    setActiveCategory(next);
    if (next === "todos") {
      setMinPrice("");
      setMaxPrice("");
      setSortOption((sort) => (sort === "price_asc" || sort === "price_desc" ? "relevance" : sort));
    }
    if (next !== "temporada") { setCheckIn(""); setCheckOut(""); }
  };

  useEffect(() => {
    queueMicrotask(() => {
      setRecentSearches(getRecentSearches());
      setRecentlyViewedIds(getRecentlyViewedIds());
    });
  }, []);

  // Bloqueia o scroll do body enquanto o modal de filtros (bottom sheet no mobile) está aberto.
  useEffect(() => {
    if (!filtersModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [filtersModalOpen]);

  useEffect(() => {
    if (!filtersModalOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select, [tabindex="0"]') ?? []);
    focusable()[0]?.focus();
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setFiltersModalOpen(false);
      if (event.key !== "Tab") return;
      const elements = focusable();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    document.addEventListener("keydown", handleKey);
    return () => { document.removeEventListener("keydown", handleKey); previousFocus?.focus(); };
  }, [filtersModalOpen, showcase]);

  const activeAdvancedCount =
    (minBedrooms !== null ? 1 : 0) +
    (minBathrooms !== null ? 1 : 0) +
    (minParking !== null ? 1 : 0) +
    (minPrice !== "" || maxPrice !== "" ? 1 : 0) +
    (selectedAmenities.length > 0 ? 1 : 0) +
    (ownerFilter !== "todos" ? 1 : 0);

  const hasActiveFilters =
    activeType !== null || activeCategory !== "todos" || activeAdvancedCount > 0 || query.trim() !== "" || Boolean(checkIn || checkOut);
  const dateError = checkIn && checkOut && checkOut <= checkIn ? "A saída precisa ser depois da entrada." : "";

  const priceError = (minPrice && !/^\d{1,10}$/.test(minPrice)) ||
    (maxPrice && !/^\d{1,10}$/.test(maxPrice))
    ? "Informe preços inteiros, maiores ou iguais a zero (até 10 dígitos)."
    : minPrice && maxPrice && Number(minPrice) > Number(maxPrice)
      ? "O preço máximo deve ser maior ou igual ao mínimo." : "";
  const currency = (value: string) => Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const priceSummary = [minPrice && `de ${currency(minPrice)}`, maxPrice && `até ${currency(maxPrice)}`].filter(Boolean).join(" ");
  const period = activeCategory === "aluguel" ? "/mês" : activeCategory === "temporada" ? "/noite" : "";

  const filtered = useMemo(() => {
    // Na busca do servidor a API já filtrou, ordenou e paginou.
    if (serverMode) return listings;
    const q = searchText(query);
    const minP = priceEnabled && minPrice && !priceError ? Number(minPrice) : null;
    const maxP = priceEnabled && maxPrice && !priceError ? Number(maxPrice) : null;

    const data = listings.filter((item) => {
      const matchesType = !activeType || item.type === activeType;
      const matchesCategory =
        activeCategory === "todos" ||
        // Modalidade pela fonte (operationType), como na busca do servidor.
        item.operationType === ({ venda: "SALE", aluguel: "MONTHLY_RENT", temporada: "DAILY_RENT" } as const)[activeCategory];
      const matchesQuery =
        !q ||
        searchText(item.name).includes(q) ||
        searchText(catalogRegion(item)).includes(q) ||
        searchText(item.cidade).includes(q) ||
        searchText(item.bairro).includes(q);

      const matchesBedrooms = minBedrooms === null || (item.bedrooms || 0) >= minBedrooms;
      const matchesBathrooms = minBathrooms === null || (item.bathrooms || 0) >= minBathrooms;
      const matchesParking = minParking === null || (item.parking || 0) >= minParking;

      const matchesMinPrice = minP === null || item.price >= minP;
      const matchesMaxPrice = maxP === null || item.price <= maxP;

      const itemAmenities = selectedAmenities.length > 0 ? parseAmenities(item.amenities) : [];
      const matchesAmenities = selectedAmenities.every((a) => itemAmenities.includes(a));

      const matchesOwner =
        ownerFilter === "todos" ||
        // Mesma regra do cartão (lib/advertiser.ts): imobiliária = organização vinculada ou conta de imobiliária.
        (ownerFilter === "proprietario" && !isAgencyListing(item)) ||
        (ownerFilter === "imobiliaria" && isAgencyListing(item));

      return (
        matchesType &&
        matchesCategory &&
        matchesQuery &&
        matchesBedrooms &&
        matchesBathrooms &&
        matchesParking &&
        matchesMinPrice &&
        matchesMaxPrice &&
        matchesAmenities &&
        matchesOwner
      );
    });

    const sorted = [...data];
    if (sortOption === "price_asc" && priceEnabled) {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortOption === "price_desc" && priceEnabled) {
      sorted.sort((a, b) => b.price - a.price);
    } else if (sortOption === "newest") {
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else {
      // "Mais relevantes": sem um motor de busca, usamos um sinal real disponível
      // (visualizações) com o mais recente como desempate — não é aleatório nem inventado.
      sorted.sort((a, b) => {
        if (b.viewCount !== a.viewCount) return b.viewCount - a.viewCount;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }

    return sorted;
  }, [
    serverMode,
    priceEnabled,
    listings,
    query,
    activeType,
    activeCategory,
    minBedrooms,
    minBathrooms,
    minParking,
    minPrice,
    maxPrice,
    selectedAmenities,
    ownerFilter,
    sortOption,
    priceError,
  ]);

  // Página atual presa à combinação de filtros/ordem: mudou qualquer um, volta pra página 1 sem
  // precisar de um efeito pra resetar.
  const filterKey = JSON.stringify([
    query,
    activeType,
    activeCategory,
    minBedrooms,
    minBathrooms,
    minParking,
    minPrice,
    maxPrice,
    selectedAmenities,
    ownerFilter,
    sortOption,
    checkIn,
    checkOut,
  ]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const totalItems = serverMode ? server.total : filtered.length;
  const pageSize = serverMode ? server.pageSize : PAGE_SIZE;
  const totalPages = serverMode ? server.totalPages : Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const requestedPage = (pageState.key === filterKey || pageState.key === "restore") ? pageState.page : 1;
  // No servidor a página pedida vai na URL; o total só se conhece depois da resposta.
  const page = serverMode ? (loading ? requestedPage : Math.min(requestedPage, totalPages)) : Math.min(requestedPage, totalPages);
  const pageListings = serverMode ? filtered : filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Restore all client filters before writing the URL or clamping the page to loaded results.
  useEffect(() => {
    const restore = () => {
      const params = new URLSearchParams(window.location.search);
      const minimum = (key: string, max: number) => {
        const n = Number(params.get(key));
        return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
      };
      queueMicrotask(() => {
        setQuery(params.get("q") ?? "");
        const type = params.get("tipo");
        setActiveType(type === "casa" || type === "apartamento" ? type : null);
        const category = params.get("categoria");
        setActiveCategory(category === "aluguel" || category === "venda" || category === "temporada" ? category : "todos");
        // Faixa e ordem por preço só com modalidade (links antigos com preço em "Todos" perdem só a faixa).
        const modal = category === "aluguel" || category === "venda" || category === "temporada";
        setMinPrice(modal ? params.get("precoMin")?.match(/^\d{1,10}$/)?.[0] ?? "" : "");
        setMaxPrice(modal ? params.get("precoMax")?.match(/^\d{1,10}$/)?.[0] ?? "" : "");
        setMinBedrooms(minimum("quartos", 4));
        setMinBathrooms(minimum("banheiros", 3));
        setMinParking(minimum("vagas", 3));
        setSelectedAmenities((params.get("comodidades") ?? "").split(",").filter(id => AVAILABLE_AMENITIES.some(a => a.id === id)));
        const owner = params.get("anunciante");
        setOwnerFilter(owner === "proprietario" || owner === "imobiliaria" ? owner : "todos");
        const sort = params.get("ordem");
        setSortOption(sort && Object.prototype.hasOwnProperty.call(SORT_LABELS, sort) && (modal || !sort.startsWith("price")) ? sort as SortOption : "relevance");
        const day = (key: string) => params.get(key)?.match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? "";
        setCheckIn(category === "temporada" ? day("entrada") : "");
        setCheckOut(category === "temporada" ? day("saida") : "");
        const restoredPage = Number(params.get("pagina"));
        setPageState({ key: "restore", page: Number.isSafeInteger(restoredPage) && restoredPage > 0 ? restoredPage : 1 });
        setUrlReady(true);
      });
    };
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  const values: Record<(typeof catalogFilters)[number], string> = {
      q: query.trim(), tipo: activeType ?? "", categoria: activeCategory === "todos" ? "" : activeCategory,
      precoMin: minPrice, precoMax: maxPrice, quartos: minBedrooms?.toString() ?? "",
      banheiros: minBathrooms?.toString() ?? "", vagas: minParking?.toString() ?? "",
      comodidades: selectedAmenities.join(","), anunciante: ownerFilter === "todos" ? "" : ownerFilter,
      ordem: sortOption === "relevance" ? "" : sortOption, pagina: page > 1 ? String(page) : "",
      entrada: checkIn && checkOut && !dateError ? checkIn : "", saida: checkIn && checkOut && !dateError ? checkOut : "",
  };
  const requestedUrl = useRef("");
  const searchSnapshot = new URLSearchParams(Object.entries(values).filter(([, value]) => value)).toString();
  const catalogPath = "/imoveis" + (searchSnapshot ? "?" + searchSnapshot : "");
  useEffect(() => {
    if (!urlReady || priceError) return;
    if (!serverMode && (loading || loadError)) return;
    const url = new URL(window.location.href);
    const filters = new URLSearchParams(searchSnapshot);
    for (const key of catalogFilters) {
      const value = filters.get(key);
      if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
    }
    if (url.href === window.location.href) { requestedUrl.current = ""; return; }
    if (!serverMode) { window.history.replaceState(window.history.state, "", url); return; }
    // Busca no servidor: a URL nova é a busca nova. Espera a digitação parar antes de buscar, e
    // não repete o pedido enquanto o anterior (mesma URL) ainda está carregando.
    const target = url.pathname + url.search + url.hash;
    if (requestedUrl.current === target) return;
    const timer = setTimeout(() => { requestedUrl.current = target; router.replace(target, { scroll: false }); }, 350);
    return () => clearTimeout(timer);
  }, [urlReady, serverMode, router, loading, loadError, priceError, searchSnapshot]);

  const restoredAnchor = useRef("");
  useEffect(() => {
    if (showcase || !urlReady || loading || loadError) return;
    const anchor = window.location.hash.slice(1);
    if (!/^(imovel|recente)-[\w-]+$/.test(anchor) || restoredAnchor.current === anchor) return;
    const link = document.getElementById(anchor);
    if (link) {
      restoredAnchor.current = anchor;
      link.focus({ preventScroll: true });
      link.scrollIntoView({ block: "center" });
    }
  }, [showcase, urlReady, loading, loadError, searchSnapshot, recentlyViewedIds]);

  if (pageState.key === "restore") {
    setPageState({ key: filterKey, page: pageState.page });
  } else if (pageState.key !== filterKey) {
    setPageState({ key: filterKey, page: 1 });
  }

  const goToPage = (next: number) => {
    setPageState({ key: filterKey, page: next });
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Na busca do servidor só a página atual está aqui: os vistos recentemente vêm da API por id.
  const [recentFromApi, setRecentFromApi] = useState<Listing[]>([]);
  const recentKey = recentlyViewedIds.join(",");
  useEffect(() => {
    if (!serverMode || !recentKey) return;
    const controller = new AbortController();
    fetchCatalogByIds(recentKey.split(","), controller.signal).then(setRecentFromApi, () => {});
    return () => controller.abort();
  }, [serverMode, recentKey]);
  const recentlyViewedListings = useMemo(() => {
    if (recentlyViewedIds.length === 0) return [];
    if (serverMode) return recentFromApi;
    const byId = new Map(listings.map((l) => [l.id, l]));
    return recentlyViewedIds.map((id) => byId.get(id)).filter((l): l is Listing => Boolean(l));
  }, [serverMode, recentFromApi, listings, recentlyViewedIds]);

  const locationSuggestions = useMemo(() => {
    const q = searchText(query);
    const seen = new Map<string, number>();
    if (regions) {
      for (const region of regions) if (!q || searchText(region.label).includes(q)) seen.set(region.label, region.count);
    } else for (const item of listings) {
      const region = catalogRegion(item);
      if (!region || (q && !searchText(region).includes(q))) continue;
      seen.set(region, (seen.get(region) ?? 0) + 1);
    }
    return Array.from(seen.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([location]) => location);
  }, [regions, listings, query]);

  const clearFilters = () => {
    setActiveType(null);
    setActiveCategory("todos");
    setMinBedrooms(null);
    setMinBathrooms(null);
    setMinParking(null);
    setMinPrice("");
    setMaxPrice("");
    setSelectedAmenities([]);
    setOwnerFilter("todos");
    setCheckIn("");
    setCheckOut("");
    setSortOption((sort) => (sort === "price_asc" || sort === "price_desc" ? "relevance" : sort));
  };

  const toggleAmenity = (id: string) => {
    setSelectedAmenities((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const submitSearch = (value: string) => {
    setQuery(value);
    if (value.trim().length >= 2) {
      addRecentSearch(value.trim());
      setRecentSearches(getRecentSearches());
    }
    setSearchOpen(false);
  };

  const handleSearchBlur = () => {
    blurTimeout.current = setTimeout(() => setSearchOpen(false), 150);
  };

  const handleSuggestionMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    if (blurTimeout.current) clearTimeout(blurTimeout.current);
  };

  const showSuggestions =
    searchOpen && (recentSearches.length > 0 || locationSuggestions.length > 0);

  // Título que descreve a busca atual, como nos portais: "Apartamentos para alugar em Timóteo".
  const noun = activeType === "casa" ? "Casas" : activeType === "apartamento" ? "Apartamentos" : "Imóveis";
  const modality = { todos: "", venda: " à venda", aluguel: " para alugar", temporada: " para temporada" }[activeCategory];
  const place = query.trim() ? ` em ${query.trim()}` : "";
  const resultsTitle = modality || place ? `${noun}${modality}${place}` : activeType ? noun : "Imóveis disponíveis";
  const countLabel = `${totalItems} ${totalItems === 1 ? "imóvel" : "imóveis"}`;

  const categoryTabs = (
    <div className={styles.modeTabs} role="group" aria-label="Modalidade">
      {(([["todos", "Todos"], ["venda", "Comprar"], ["aluguel", "Alugar"], ["temporada", "Temporada"]]) as const).map(([value, label]) => (
        <button key={value} type="button" aria-pressed={activeCategory === value}
          className={`${styles.modeTab} ${activeCategory === value ? styles.modeTabActive : ""}`}
          onClick={() => setCategory(value)}>
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <div className={`${styles.explorerContainer} ${showcase ? styles.showcaseExplorer : styles.publicExplorer}`}>
      <div className={showcase ? styles.searchControls : styles.toolbar}>
      <div className={styles.searchPrimary}>
      {!showcase && categoryTabs}
      {/* ── BUSCA ── */}
      <div className={styles.searchRow}>
        <div className={styles.searchBox}>
          <Search size={18} className={styles.searchIcon} />
          <input
            className={styles.searchInput}
            placeholder="Busque por cidade, bairro ou imóvel..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearchOpen(true)}
            onBlur={handleSearchBlur}
            role="combobox"
            aria-haspopup="dialog"
            aria-expanded={showSuggestions}
            aria-controls={showSuggestions ? suggestionsId : undefined}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitSearch(query);
              if (e.key === "Escape") setSearchOpen(false);
              if (e.key === "ArrowDown") { e.preventDefault(); document.getElementById(suggestionsId)?.querySelector<HTMLButtonElement>("button")?.focus(); }
            }}
            aria-label="Buscar imóveis por cidade, bairro ou nome"
          />
          {query && (
            <button
              type="button"
              className={styles.clearQueryBtn}
              onMouseDown={handleSuggestionMouseDown}
              onClick={() => setQuery("")}
              aria-label="Limpar busca"
            >
              <X size={13} />
            </button>
          )}

          {showSuggestions && (
            <div id={suggestionsId} className={styles.suggestionsPanel} role="dialog" aria-label="Sugestões de localização"
              onFocus={() => { if (blurTimeout.current) clearTimeout(blurTimeout.current); }}
              onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false); }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.currentTarget.parentElement?.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus();
                  setSearchOpen(false);
                }
              }}>
              {recentSearches.length > 0 && (
                <div className={styles.suggestionGroup}>
                  <span className={styles.suggestionGroupLabel}>Buscas recentes</span>
                  {recentSearches.map((term) => (
                    <div key={term} className={styles.suggestionRow}>
                      <button
                        type="button"
                        className={styles.suggestionItem}
                        onMouseDown={handleSuggestionMouseDown}
                        onClick={() => submitSearch(term)}
                      >
                        <Clock size={14} className={styles.suggestionIcon} />
                        <span>{term}</span>
                      </button>
                      <button
                        type="button"
                        className={styles.suggestionRemove}
                        aria-label={`Remover "${term}" das buscas recentes`}
                        onMouseDown={handleSuggestionMouseDown}
                        onClick={() => {
                          removeRecentSearch(term);
                          setRecentSearches(getRecentSearches());
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {locationSuggestions.length > 0 && (
                <div className={styles.suggestionGroup}>
                  <span className={styles.suggestionGroupLabel}>
                    {query ? "Localizações" : "Locais com mais imóveis"}
                  </span>
                  {locationSuggestions.map((location) => (
                    <button
                      key={location}
                      type="button"
                      className={styles.suggestionItem}
                      onMouseDown={handleSuggestionMouseDown}
                      onClick={() => submitSearch(location)}
                    >
                      <MapPin size={14} className={styles.suggestionIcon} />
                      <span>{location}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

        {showcase && <div className={styles.filterGroup}>
          <FilterChip label="Todos" active={activeCategory === "todos"} onClick={() => setCategory("todos")} />
          <FilterChip
            label="Alugar"
            active={activeCategory === "aluguel"}
            onClick={() => setCategory(activeCategory === "aluguel" ? "todos" : "aluguel")}
          />
          <FilterChip
            label="Comprar"
            active={activeCategory === "venda"}
            onClick={() => setCategory(activeCategory === "venda" ? "todos" : "venda")}
          />
          <FilterChip
            label="Temporada"
            active={activeCategory === "temporada"}
            onClick={() => setCategory(activeCategory === "temporada" ? "todos" : "temporada")}
          />
        </div>}

        {!showcase && (
          <button type="button" className={styles.mobileFiltersBtn} onClick={() => setFiltersModalOpen(true)}
            aria-label={activeAdvancedCount > 0 ? `Filtros, ${activeAdvancedCount} ativos` : "Filtros"}>
            <SlidersHorizontal size={18} aria-hidden="true" />
            <span aria-hidden="true">Filtros</span>
            {activeAdvancedCount > 0 && <span className={styles.activeBadge}>{activeAdvancedCount}</span>}
          </button>
        )}

      </div>
      {/* ── FILTROS PRIMÁRIOS ── */}
      <div className={styles.filtersBar}>


        <div className={styles.filterGroup}>
          <FilterChip
            label="Casa"
            icon={<Home size={14} />}
            active={activeType === "casa"}
            onClick={() => setActiveType(activeType === "casa" ? null : "casa")}
          />
          <FilterChip
            label="Apartamento"
            icon={<Building2 size={14} />}
            active={activeType === "apartamento"}
            onClick={() => setActiveType(activeType === "apartamento" ? null : "apartamento")}
          />
        </div>

        {serverMode && activeCategory === "temporada" && (
          <div className={styles.stayDates} role="group" aria-label="Datas da estadia">
            <label>Entrada<input type="date" value={checkIn} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setCheckIn(e.target.value)} aria-invalid={Boolean(dateError)} /></label>
            <label>Saída<input type="date" value={checkOut} min={checkIn || new Date().toISOString().slice(0, 10)} onChange={(e) => setCheckOut(e.target.value)} aria-invalid={Boolean(dateError)} /></label>
          </div>
        )}
        <button type="button" className={`${styles.advancedToggleBtn} ${styles.quickPrice}`} onClick={() => { setFiltersModalOpen(true); requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLElement>(priceEnabled ? 'input[aria-label="Preço mínimo"]' : '[data-price-modality] button')?.focus()); }}>Preço{priceSummary ? `: ${priceSummary}${period}` : ""}</button>
        <label className={styles.quickSelect}>Quartos
          <select aria-label="Quantidade mínima de quartos" value={minBedrooms ?? ""} onChange={event => setMinBedrooms(event.target.value ? Number(event.target.value) : null)}>
            <option value="">Qualquer</option>{[1, 2, 3, 4].map(n => <option key={n} value={n}>{n}+</option>)}
          </select>
        </label>
        <button
          type="button"
          className={`${styles.advancedToggleBtn} ${activeAdvancedCount > 0 ? styles.advancedToggleActive : ""}`}
          onClick={() => setFiltersModalOpen(true)}
        >
          <SlidersHorizontal size={14} />
          <span>Mais filtros</span>
          {activeAdvancedCount > 0 && <span className={styles.activeBadge}>{activeAdvancedCount}</span>}
        </button>

        {hasActiveFilters && (
          <button type="button" className={styles.clearBtn} onClick={clearFilters}>
            <X size={13} />
            Limpar filtros
          </button>
        )}
      </div>

      </div>
      {hasActiveFilters && <div className={styles.activeFilters} aria-label="Filtros ativos">
        {query.trim() && <button type="button" onClick={() => setQuery("")} aria-label="Remover localização">{query} <X size={14} /></button>}
        {activeType && <button type="button" onClick={() => setActiveType(null)} aria-label="Remover tipo de imóvel">{activeType === "casa" ? "Casa" : "Apartamento"} <X size={14} /></button>}
        {activeCategory !== "todos" && <button type="button" onClick={() => setCategory("todos")} aria-label="Remover modalidade">{activeCategory === "venda" ? "Comprar" : activeCategory === "aluguel" ? "Alugar" : "Temporada"} <X size={14} /></button>}
        {(minPrice || maxPrice) && <button type="button" onClick={() => { setMinPrice(""); setMaxPrice(""); }} aria-label="Remover faixa de preço">{priceSummary}{period} <X size={14} /></button>}
        {minBedrooms !== null && <button type="button" onClick={() => setMinBedrooms(null)} aria-label="Remover filtro de quartos">{minBedrooms}+ quartos <X size={14} /></button>}
        {minBathrooms !== null && <button type="button" onClick={() => setMinBathrooms(null)} aria-label="Remover filtro de banheiros">{minBathrooms}+ banheiros <X size={14} /></button>}
        {minParking !== null && <button type="button" onClick={() => setMinParking(null)} aria-label="Remover filtro de vagas">{minParking}+ vagas <X size={14} /></button>}
        {selectedAmenities.map(id => <button type="button" key={id} onClick={() => toggleAmenity(id)} aria-label={`Remover ${AVAILABLE_AMENITIES.find(a => a.id === id)?.label}`}>{AVAILABLE_AMENITIES.find(a => a.id === id)?.label} <X size={14} /></button>)}
        {ownerFilter !== "todos" && <button type="button" onClick={() => setOwnerFilter("todos")} aria-label="Remover filtro de anunciante">{ownerFilter === "imobiliaria" ? "Imobiliária" : "Proprietário"} <X size={14} /></button>}
        {checkIn && checkOut && !dateError && <button type="button" onClick={() => { setCheckIn(""); setCheckOut(""); }} aria-label="Remover datas">{new Date(checkIn + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })} – {new Date(checkOut + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })} <X size={14} /></button>}
      </div>}
      {priceError && <p className={styles.validationError} role="alert">{priceError}</p>}
      {dateError && <p className={styles.validationError} role="alert">{dateError}</p>}
      {serverMode && !loading && server.ignored.filter((i) => i.field !== "datas" || !dateError).map((i) => <p key={i.field} className={styles.filterHint} role="status">{i.reason}</p>)}

      {/* ── MODAL DE FILTROS AVANÇADOS (bottom sheet no mobile) ── */}
      {filtersModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setFiltersModalOpen(false)}>
          <div
            ref={dialogRef}
            className={styles.modalPanel}
            role="dialog"
            aria-modal="true"
            aria-label="Filtros avançados"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Filtros</h2>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setFiltersModalOpen(false)}
                aria-label="Fechar filtros"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <section className={styles.filterSection}>
                <h3 className={styles.filterSectionTitle}>Tipo de imóvel</h3>
                <div className={styles.filterGroup}>
                  <FilterChip label="Todos" active={activeType === null} onClick={() => setActiveType(null)} />
                  <FilterChip label="Casa" active={activeType === "casa"} onClick={() => setActiveType(activeType === "casa" ? null : "casa")} />
                  <FilterChip label="Apartamento" active={activeType === "apartamento"} onClick={() => setActiveType(activeType === "apartamento" ? null : "apartamento")} />
                </div>
              </section>

              <section className={styles.filterSection}>
                <h3 className={styles.filterSectionTitle}>Preço (R$){period || (activeCategory === "venda" ? " · valor total" : "")}</h3>
                {!priceEnabled && <>
                  <p className={styles.filterHint}>Venda, aluguel mensal e diária têm valores de natureza diferente. Escolha a modalidade para filtrar por preço:</p>
                  <div className={styles.filterGroup} data-price-modality>
                    <FilterChip label="Comprar" active={false} onClick={() => setCategory("venda")} />
                    <FilterChip label="Alugar (mês)" active={false} onClick={() => setCategory("aluguel")} />
                    <FilterChip label="Temporada (noite)" active={false} onClick={() => setCategory("temporada")} />
                  </div>
                </>}
                {priceEnabled && <div className={styles.priceRow}>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    aria-invalid={Boolean(priceError)}
                    inputMode="numeric"
                    placeholder="Mínimo"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className={styles.priceInput}
                    aria-label="Preço mínimo"
                  />
                  <span className={styles.priceDash}>até</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    aria-invalid={Boolean(priceError)}
                    inputMode="numeric"
                    placeholder="Máximo"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className={styles.priceInput}
                    aria-label="Preço máximo"
                  />
                </div>}
                {priceError && <p className={styles.validationError} role="alert">{priceError}</p>}
              </section>

              <section className={styles.filterSection}>
                <h3 className={styles.filterSectionTitle}>Características</h3>
                <div className={styles.advancedGrid}>
                  <div className={styles.advancedGroup}>
                    <label className={styles.advancedLabel}>
                      <BedDouble size={13} /> Quartos
                    </label>
                    <div className={styles.numButtons}>
                      {[1, 2, 3, 4].map((num) => (
                        <button
                          key={num}
                          type="button"
                          className={`${styles.numBtn} ${minBedrooms === num ? styles.numBtnActive : ""}`}
                          aria-pressed={minBedrooms === num}
                          onClick={() => setMinBedrooms(minBedrooms === num ? null : num)}
                        >
                          {num}+
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.advancedGroup}>
                    <label className={styles.advancedLabel}>
                      <Bath size={13} /> Banheiros
                    </label>
                    <div className={styles.numButtons}>
                      {[1, 2, 3].map((num) => (
                        <button
                          key={num}
                          type="button"
                          className={`${styles.numBtn} ${minBathrooms === num ? styles.numBtnActive : ""}`}
                          aria-pressed={minBathrooms === num}
                          onClick={() => setMinBathrooms(minBathrooms === num ? null : num)}
                        >
                          {num}+
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.advancedGroup}>
                    <label className={styles.advancedLabel}>
                      <Car size={13} /> Vagas
                    </label>
                    <div className={styles.numButtons}>
                      {[1, 2, 3].map((num) => (
                        <button
                          key={num}
                          type="button"
                          className={`${styles.numBtn} ${minParking === num ? styles.numBtnActive : ""}`}
                          aria-pressed={minParking === num}
                          onClick={() => setMinParking(minParking === num ? null : num)}
                        >
                          {num}+
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <section className={styles.filterSection}>
                <h3 className={styles.filterSectionTitle}>Comodidades</h3>
                <div className={styles.amenitiesGrid}>
                  {AVAILABLE_AMENITIES.map(({ id, label, icon: Icon }) => {
                    const active = selectedAmenities.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`${styles.amenityBtn} ${active ? styles.amenityBtnActive : ""}`}
                        onClick={() => toggleAmenity(id)}
                        aria-pressed={active}
                      >
                        <Icon size={15} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className={styles.filterSection}>
                <h3 className={styles.filterSectionTitle}>Anunciante</h3>
                <div className={styles.numButtons}>
                  <button
                    type="button"
                    className={`${styles.numBtn} ${ownerFilter === "proprietario" ? styles.numBtnActive : ""}`}
                    onClick={() => setOwnerFilter(ownerFilter === "proprietario" ? "todos" : "proprietario")}
                  >
                    <User size={13} style={{ marginRight: 6 }} />
                    Direto com proprietário
                  </button>
                  <button
                    type="button"
                    className={`${styles.numBtn} ${ownerFilter === "imobiliaria" ? styles.numBtnActive : ""}`}
                    onClick={() => setOwnerFilter(ownerFilter === "imobiliaria" ? "todos" : "imobiliaria")}
                  >
                    <Building size={13} style={{ marginRight: 6 }} />
                    Imobiliária
                  </button>
                </div>
              </section>
            </div>

            <div className={styles.modalFooter}>
              <button type="button" className={styles.modalClearBtn} onClick={clearFilters}>
                Limpar todos os filtros
              </button>
              <button
                type="button"
                disabled={Boolean(priceError) || (loading && !serverMode)}
                className={styles.modalApplyBtn}
                onClick={() => setFiltersModalOpen(false)}
              >
                {serverMode ? "Ver imóveis" : loading ? "Carregando imóveis…" : `Ver ${totalItems} ${totalItems === 1 ? "imóvel" : "imóveis"}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── RESULTADOS ── */}
      {(!loadError || !showcase) && (
        <div className={styles.resultsHeader} ref={resultsRef}>
          {showcase ? (
            <span className={styles.resultsCount} role="status" aria-live="polite">
              {loading ? <span style={{ visibility: "hidden" }} aria-hidden="true">0 imóveis encontrados</span> : <>{totalItems} {totalItems === 1 ? "imóvel encontrado" : "imóveis encontrados"}</>}
            </span>
          ) : (
            <div className={styles.resultsHeading}>
              <h1 className={styles.resultsTitle}>{resultsTitle}</h1>
              <p className={styles.resultsCount} role="status" aria-live="polite">
                {loading ? "Buscando imóveis…" : loadError ? "" : `${countLabel} ${totalItems === 1 ? "encontrado" : "encontrados"}`}
              </p>
            </div>
          )}

          {!loadError && <label className={styles.sortLabel}>
            <span className={styles.sortLabelText}>Ordenar por</span>
            <select
              className={styles.sortSelect}
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value as SortOption)}
            >
              {(Object.keys(SORT_LABELS) as SortOption[]).map((option) => (
                <option key={option} value={option} disabled={!priceEnabled && option.startsWith("price")}>
                  {SORT_LABELS[option]}
                </option>
              ))}
            </select>
          </label>}
        </div>
      )}

      {loading ? (
        <ListingSkeletons explore={!showcase} />
      ) : loadError ? (
        <ErrorState message="Tente novamente em alguns instantes. Seus filtros continuam aplicados." />
      ) : pageListings.length === 0 ? (
        <div className={styles.emptyStateContainer}>
          <Filter size={32} className={styles.emptyIcon} />
          <p className={styles.emptyTitle}>Nenhum imóvel encontrado</p>
          <p className={styles.emptySubtitle}>{hasActiveFilters ? "Experimente remover um dos filtros acima para ampliar sua busca." : "Ainda não há imóveis disponíveis. Volte em breve para conferir novos anúncios."}</p>
          {hasActiveFilters && (
            <button type="button" className={styles.emptyResetBtn} onClick={clearFilters}>
              Limpar filtros
            </button>
          )}
        </div>
      ) : (
        <>
          <div className={`${styles.grid} ${showcase ? styles.showcaseGrid : ""}`}>
            {pageListings.map((listing, index) => (
              <ListingCard key={listing.id} listing={listing} explore={!showcase} isAdmin={isAdmin} priority={page === 1 && index < 4}
                returnTo={showcase ? undefined : catalogPath + "#imovel-" + listing.id} />
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            itemLabel={totalItems === 1 ? "imóvel" : "imóveis"}
            onPageChange={goToPage}
          />
        </>
      )}
      {/* ── VISTOS RECENTEMENTE ── */}
      {!hasActiveFilters && recentlyViewedListings.length > 0 && (
        <section className={styles.recentSection}>
          <h2 className={styles.recentTitle}>Vistos recentemente</h2>
          <div className={styles.recentRail}>
            {recentlyViewedListings.map((listing) => (
              <Link key={listing.id} id={"recente-" + listing.id}
                href={listingHref(listing.id, showcase ? undefined : catalogPath + "#recente-" + listing.id)}
                onNavigate={() => rememberCatalogCard("recente-" + listing.id)} className={styles.recentCard}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  {...thumbnailImgProps(listing.images[0]?.url)}
                  alt={listing.name}
                  className={styles.recentImage}
                  loading="lazy"
                />
                <div className={styles.recentInfo}>
                  <span className={styles.recentName}>{listing.name}</span>
                  <span className={styles.recentLocation}>{catalogRegion(listing) || "Região não informada"}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

    </div>
  );
}
