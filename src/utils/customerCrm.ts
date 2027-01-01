export interface CrmCustomer {
  phone: string;
  name: string;
  address: string;
  totalOrders: number;
  lastOrderDate: string;
  isLoyal?: boolean;
}

export const getSavedCustomers = (): Record<string, CrmCustomer> => {
  try {
    if (typeof window === 'undefined') return {};
    const raw = localStorage.getItem('garson_crm_customers');
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    console.warn('Could not read CRM customers:', err);
    return {};
  }
};

export const saveOrUpdateCustomerCRM = (customer: { name?: string; phone?: string; address?: string }): CrmCustomer | null => {
  if (!customer.phone || !customer.phone.trim()) return null;
  const cleanPhone = customer.phone.trim();
  const customers = getSavedCustomers();

  const existing = customers[cleanPhone] || {
    phone: cleanPhone,
    name: customer.name?.trim() || 'عميل دائم',
    address: customer.address?.trim() || '',
    totalOrders: 0,
    lastOrderDate: new Date().toISOString(),
  };

  const updated: CrmCustomer = {
    ...existing,
    name: customer.name?.trim() || existing.name,
    address: customer.address?.trim() || existing.address,
    totalOrders: (existing.totalOrders || 0) + 1,
    lastOrderDate: new Date().toISOString(),
    isLoyal: true,
  };

  customers[cleanPhone] = updated;
  try {
    localStorage.setItem('garson_crm_customers', JSON.stringify(customers));
  } catch (err) {
    console.warn('Could not save CRM customer:', err);
  }
  return updated;
};

export const findCustomerByPhone = (phone: string): CrmCustomer | null => {
  if (!phone || !phone.trim()) return null;
  const cleanPhone = phone.trim();
  const customers = getSavedCustomers();

  // Direct exact match
  if (customers[cleanPhone]) {
    return customers[cleanPhone];
  }

  // Match by trailing digits (ignoring spaces/country codes)
  const digitsOnly = cleanPhone.replace(/\D/g, '');
  if (digitsOnly.length >= 7) {
    const match = Object.values(customers).find((c) => {
      const cDigits = c.phone.replace(/\D/g, '');
      return cDigits.endsWith(digitsOnly.slice(-8)) || digitsOnly.endsWith(cDigits.slice(-8));
    });
    if (match) return match;
  }

  return null;
};
