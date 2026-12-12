package com.puff.tech.financemanagement.service;

import com.puff.tech.financemanagement.enums.FinanceEntryType;
import com.puff.tech.financemanagement.repository.CashbookEntry;
import com.puff.tech.financemanagement.repository.CashbookEntryRepository;
import com.puff.tech.financemanagement.repository.ExpenseEntry;
import com.puff.tech.financemanagement.repository.ExpenseEntryRepository;
import com.puff.tech.financemanagement.repository.IncomeEntry;
import com.puff.tech.financemanagement.repository.IncomeEntryRepository;
import jakarta.inject.Singleton;

@Singleton
public class FinanceEntryStores {

    private final FinanceEntryStore<IncomeEntry> income;
    private final FinanceEntryStore<ExpenseEntry> expense;
    private final FinanceEntryStore<CashbookEntry> cashbook;

    public FinanceEntryStores(IncomeEntryRepository incomeRepo,
                              ExpenseEntryRepository expenseRepo,
                              CashbookEntryRepository cashbookRepo) {
        this.income = new FinanceEntryStore<>(FinanceEntryType.INCOME, IncomeEntry::new,
                incomeRepo::findAllForMember, incomeRepo::findByIdAndMemberId, incomeRepo::findMaxSeqNo,
                incomeRepo::save, incomeRepo::update, incomeRepo::delete);
        this.expense = new FinanceEntryStore<>(FinanceEntryType.EXPENSE, ExpenseEntry::new,
                expenseRepo::findAllForMember, expenseRepo::findByIdAndMemberId, expenseRepo::findMaxSeqNo,
                expenseRepo::save, expenseRepo::update, expenseRepo::delete);
        this.cashbook = new FinanceEntryStore<>(FinanceEntryType.CASHBOOK, CashbookEntry::new,
                cashbookRepo::findAllForMember, cashbookRepo::findByIdAndMemberId, cashbookRepo::findMaxSeqNo,
                cashbookRepo::save, cashbookRepo::update, cashbookRepo::delete);
    }

    public FinanceEntryStore<?> of(FinanceEntryType type) {
        return switch (type) {
            case INCOME -> income;
            case EXPENSE -> expense;
            case CASHBOOK -> cashbook;
        };
    }
}
