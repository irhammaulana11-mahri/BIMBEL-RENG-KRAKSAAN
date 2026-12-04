import { Helmet, HelmetProvider } from "react-helmet-async";

const SITUS = "Bimbel Reng Kraksaan";

// Judul & deskripsi per halaman. Tanpa `title` dipakai nama lembaga saja.
const PageMeta = ({ title, description, noindex = false }) => (
  <Helmet>
    <title>{title ? `${title} | ${SITUS}` : SITUS}</title>
    {description && <meta name="description" content={description} />}
    {noindex && <meta name="robots" content="noindex" />}
  </Helmet>
);

export const AppWrapper = ({ children }) => <HelmetProvider>{children}</HelmetProvider>;

export default PageMeta;
