import type { FrameworkNode } from "./types";

function uid(): string {
  return globalThis.crypto.randomUUID();
}

function node(label: string, children: FrameworkNode[] = [], url?: string): FrameworkNode {
  return { id: uid(), label, url, children };
}

function leaf(label: string, url?: string): FrameworkNode {
  return node(label, [], url);
}

/**
 * Стартовый шаблон OSINT-фреймворка.
 * Только легальные открытые источники: без слитых баз, даркнета и взлома.
 */
export function buildFrameworkTemplate(rootLabel = "OSINT-фреймворк"): FrameworkNode {
  return node(rootLabel, [
    node("Никнеймы и имена", [
      node("Поиск по никнейму", [
        leaf("Namechk", "https://namechk.com"),
        leaf("WhatsMyName", "https://whatsmyname.app"),
        leaf("UserSearch.org", "https://usersearch.org"),
        leaf("CheckUsernames", "https://checkusernames.com"),
      ]),
      node("Поиск людей (публ.)", [
        leaf("Webmii", "https://webmii.com"),
        leaf("TruePeopleSearch", "https://truepeoplesearch.com"),
      ]),
    ]),
    node("Соцсети и форумы", [
      node("Поиск по платформам", [
        leaf("Поиск ВКонтакте (открытый)"),
        leaf("Поиск Telegram (публ. каналы)"),
        leaf("Reddit Search", "https://reddit.com/search"),
      ]),
      node("Профили и контакты", [leaf("LinkedIn (публ. профили)"), leaf("Одноклассники (публ.)")]),
    ]),
    node("Домены и IP", [
      node("WHOIS / RDAP", [
        leaf("RDAP.org", "https://rdap.org"),
        leaf("ICANN Lookup", "https://lookup.icann.org"),
      ]),
      node("DNS-записи", [
        leaf("Cloudflare DNS", "https://cloudflare-dns.com"),
        leaf("MXToolbox", "https://mxtoolbox.com"),
      ]),
      node("Сертификаты и поддомены", [leaf("crt.sh", "https://crt.sh")]),
    ]),
    node("Изображения и видео", [
      node("Обратный поиск", [
        leaf("Google Images", "https://images.google.com"),
        leaf("Яндекс Картинки", "https://yandex.ru/images"),
        leaf("TinEye", "https://tineye.com"),
      ]),
      node("Метаданные", [leaf("ExifTool (локально)", "https://exiftool.org")]),
      node("Видео и кадры", [leaf("InVID / WeVerify", "https://www.invid-project.eu")]),
    ]),
    node("Документы и реестры", [
      node("Компании и юрлица", [
        leaf("OpenCorporates", "https://opencorporates.com"),
        leaf("Национальные реестры (публ.)"),
      ]),
      node("Публикации и наука", [
        leaf("Google Scholar", "https://scholar.google.com"),
        leaf("CyberLeninka", "https://cyberleninka.ru"),
      ]),
    ]),
    node("Геолокация и карты", [
      leaf("OpenStreetMap", "https://www.openstreetmap.org"),
      leaf("Google Maps", "https://maps.google.com"),
      leaf("Wikimapia", "https://wikimapia.org"),
      leaf("Панорамы и стритвью"),
    ]),
    node("Транспорт", [
      leaf("FlightRadar24", "https://flightradar24.com"),
      leaf("MarineTraffic", "https://marinetraffic.com"),
    ]),
    node("Публичные данные", [
      leaf("data.gov", "https://data.gov"),
      leaf("World Bank Open Data", "https://data.worldbank.org"),
      leaf("Our World in Data", "https://ourworldindata.org"),
    ]),
    node("Архивы и кэш", [
      leaf("Wayback Machine", "https://web.archive.org"),
      leaf("archive.today", "https://archive.ph"),
    ]),
    node("Криптовалюты (публ.)", [
      leaf("Blockchain.com Explorer", "https://blockchain.com/explorer"),
      leaf("Etherscan", "https://etherscan.io"),
    ]),
    node("Объявления и маркеты", [leaf("Поиск по публичным объявлениям"), leaf("Avito / Craigslist (публ.)")]),
    node("Языки и перевод", [
      leaf("DeepL", "https://deepl.com"),
      leaf("Google Translate", "https://translate.google.com"),
    ]),
    node("Справочники аналитика", [
      leaf("IntelTechniques", "https://inteltechniques.com"),
      leaf("OSINT Framework (справочник)", "https://osintframework.com"),
      leaf("Граф связей DrosGraph (внутри)"),
    ]),
    node("Обучение и этика", [
      leaf("Правила этики DrosGraph (внутри)"),
      leaf("Методология: факт → источник → дата среза"),
    ]),
  ]);
}
