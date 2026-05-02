import { Country } from '../../../data/countries';

export type StepId = 'username' | 'contact' | 'otp' | 'success';

export interface Step1Data {
  username: string;
  contact: string;
  contactType: 'email' | 'phone';
  selectedCountry: Country;
}

export interface Step2Data {
  otp: string;
  newPassword: string;
  confirmPassword: string;
}
