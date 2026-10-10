import { SITE_NAME, SITE_DESCRIPTION } from '../consts';
import { contact } from '../features/yezfuel/contact/config.js';

export function structuredData(canonical: URL, title: string, description: string, image: URL) {
  const home = new URL('/', canonical).href;
  const url = canonical.href;
  const organization = `${home}#organization`;
  const website = `${home}#website`;
  const page = `${url}#webpage`;
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'Organization', '@id': organization,
      name: SITE_NAME, alternateName: 'YEZ Fuel Trading', url: home,
      description: SITE_DESCRIPTION, foundingDate: '2021',
      logo: { '@type': 'ImageObject', url: new URL('/icon-512.png', home).href, width: 512, height: 512 },
      email: contact.email, telephone: contact.phone,
      address: { '@type': 'PostalAddress', streetAddress: 'Barsha Heights', addressLocality: 'Dubai', addressCountry: 'AE' },
      areaServed: { '@type': 'Country', name: 'United Arab Emirates' },
      contactPoint: { '@type': 'ContactPoint', contactType: 'sales', email: contact.email, telephone: contact.phone },
    },
    { '@type': 'WebSite', '@id': website, url: home, name: SITE_NAME, publisher: { '@id': organization }, inLanguage: 'en' },
    {
      '@type': 'WebPage',
      '@id': page, url, name: title, description, inLanguage: 'en',
      isPartOf: { '@id': website }, about: { '@id': organization },
      primaryImageOfPage: { '@type': 'ImageObject', url: image.href },
    },
  ];
  return { '@context': 'https://schema.org', '@graph': graph };
}
