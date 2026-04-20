import { ADDRESS, PHONE, EMAIL } from '@/lib/constants';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work';

const StructuredData = () => {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": ["AutoDealer", "AutoRepair"],
    "name": "AutoNova",
    "description": "AutoNova Aurich - Ihr Partner für Gebrauchtwagen, Reifenwechsel und professionellen Kfz-Service in Ostfriesland.",
    "image": `${siteUrl}/og-image.jpg`,
    "@id": `${siteUrl}/#localbusiness`,
    "url": siteUrl,
    "telephone": PHONE,
    "email": EMAIL,
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Leerer Landstraße 105",
      "addressLocality": "Aurich",
      "postalCode": "26605",
      "addressCountry": "DE"
    },
    "geo": {
      "@type": "GeoCoordinates",
      "latitude": 53.4682,
      "longitude": 7.4831
    },
    "openingHoursSpecification": [
      {
        "@type": "OpeningHoursSpecification",
        "dayOfWeek": [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday"
        ],
        "opens": "08:00",
        "closes": "17:00"
      },
      {
        "@type": "OpeningHoursSpecification",
        "dayOfWeek": "Saturday",
        "opens": "09:00",
        "closes": "14:00",
        "description": "By appointment"
      }
    ],
    "sameAs": [
      siteUrl
      // Add social links here if provided (e.g. Facebook/Instagram)
    ],
    "priceRange": "$$"
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
};

export default StructuredData;
