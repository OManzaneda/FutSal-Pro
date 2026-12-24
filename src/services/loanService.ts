import { localDataService } from './localDataService';
import { Loan } from '../types';

const COLLECTION = 'loans';

export const loanService = {
  async getAll(): Promise<Loan[]> {
    return await localDataService.getAll(COLLECTION) as Loan[];
  },

  async create(loan: Omit<Loan, 'id'>): Promise<Loan> {
    const id = crypto.randomUUID();
    const newLoan: Loan = { ...loan, id };
    await localDataService.save(COLLECTION, id, newLoan);
    return newLoan;
  },

  async update(loan: Loan): Promise<void> {
    await localDataService.save(COLLECTION, loan.id, loan);
  },

  async remove(id: string): Promise<void> {
    await localDataService.remove(COLLECTION, id);
  }
};
