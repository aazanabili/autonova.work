'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { WHATSAPP_NUMBER } from '@/lib/constants';

export default function WhatsAppButton() {
  return (
    <a 
      href={`https://wa.me/${WHATSAPP_NUMBER}`} 
      target="_blank" 
      className="whatsapp-float" 
      aria-label="Contact via WhatsApp"
    >
      <FontAwesomeIcon icon={faWhatsapp} />
    </a>
  );
}
