import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { Login } from './pages/Login';
import Dashboard from './pages/Dashboard';
import { POS } from './pages/POS';
import { Customers } from './features/customerpayment/pages/Customers';
import { AddCustomer } from './pages/AddCustomer';
import { AddSupplier } from './pages/AddSupplier';
import { CustomerStatement } from './pages/CustomerStatement';
import { SupplierStatement } from './pages/SupplierStatement';
import { EditCustomerStatement } from './pages/EditCustomerStatement';
import { CustomerProfile } from './pages/CustomerProfile';
import { CustomerStatements } from '@/features/customerpayment/pages/CustomerStatements';
import { AuthProvider, useAuth } from './core/auth/AuthContext';
import { AppSettingsProvider } from './context/AppSettingsContext';
import { Suppliers } from './features/supplierpayment/pages/Suppliers';
import { CustomerListReportPdf } from './features/customerpayment/components/CustomerListReportPdf';
import { SupplierListReportPdf } from './features/supplierpayment/pages/SupplierListReportPdf';
import { CustomerStatementsReport } from './features/customerpayment/pages/CustomerStatementsReport';
import { SupplierStatementsReport } from './features/supplierpayment/pages/SupplierStatementsReport';
import { DownloadCustomerStatementReport } from './pages/DownloadCustomerStatementReport';
import { AddItem } from './features/inventoryManagement/pages/AddItem';
import { Sales } from './features/inventoryManagement/pages/Sales';
import { AddSalesBill } from './features/inventoryManagement/pages/AddSalesBill';
import { StaffManagement } from './pages/StaffManagement';
import { AddStaff } from './pages/AddStaff';
import { StaffProfile } from './pages/StaffProfile';
import { StaffPayment } from './features/staffpayment/StaffPayment';
import { AddPayments } from './features/staffpayment/AddPayments';
import { AddKhataBook } from './features/onboarding/pages/AddKhataBook';
import { Service } from './pages/Service';
import { AddService } from './pages/AddService';
import Navbar from './components/Navbar';
import { SMS } from './pages/SMS';
import { AddSMS } from './pages/AddSMS';
import { PaymentGateway } from './pages/PaymentGateway';
import { AddPaymentGateway } from './pages/AddPaymentGateway';
import { AddRole } from './pages/AddRole';
import { Permission } from './pages/Permission';
import { BillsAndPrintSelling } from './pages/BillsAndPrintSelling';
import { OrganizationManagement } from './features/onboarding/pages/OrganizationManagement';
import { AddUser } from './pages/AddUser';
import { RentalItem } from './features/rental/pages/RentalItem';
import { AddRentalItem } from './features/rental/pages/AddRentalItem';
import { RentalStatement } from './features/rental/pages/RentalStatement';
import { RentalListReportPdf } from './features/rental/pages/RentalListReportPdf';
import { AppSetting } from './pages/AppSetting';
import { Purchase } from './features/inventoryManagement/pages/Purchase';
import { AddPurchase } from './features/inventoryManagement/pages/AddPurchase';
import { AddCategory } from './pages/AddCategory';
import { IncomeList, ExpensesList, CashbookList } from './features/finance/pages/FinanceEntries';
import { AddIncomeEntry, AddExpenseEntry, AddCashbookEntry } from './features/finance/pages/FinanceEntryForm';
// import { YouGave } from './features/customerpayment/components/YouGave';
// import { YouReceived } from './features/customerpayment/components/YouReceived';
import { EditTransactionPopupPage } from './pages/EditTransactionPopupPage';
import { SupplierStatements } from './features/supplierpayment/pages/SupplierStatements';
import { Branch } from './pages/Branch';
import './styles/Common.css';
import './styles/Buttons.css';
import './styles/ConfirmationModal.css';
import './styles/BackButton.css';
import './styles/FormLayout.css';
import './styles/Button.css';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import { Bills } from './pages/Bills';
import BusinessSetting from './pages/BusinessSetting';
import DashboardSetting from './pages/DashboardSetting';
import RecycleBin from './pages/RecycleBin';
import OrganizationSubscriptionSetting from './pages/OrganizationSubscriptionSetting';
import {RoleManagement} from "@/features/roleAndPermissions/pages/RoleManagement";
import SupplierProfile from "@/pages/SupplierProfile";
import {AddOrganization} from "@/features/onboarding/components/AddOrganization";
import UserManagement from "@/features/user/pages/UserManagement";
import { Products } from "@/features/inventoryManagement/pages/Products";
import { LoanManagement } from "@/features/loan/pages/LoanManagement";
import { LoanStatement } from "@/features/loan/pages/LoanStatement";
import { AddLoan } from "@/features/loan/pages/AddLoan";
import { ReportsPage } from "@/features/reports/pages/ReportsPage";
import { IntegrationSettingsPage } from "@/features/settings/pages/IntegrationSettingsPage";
import { ProtectedRoute } from './core/rbac/ProtectedRoute';

const PrivateRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? (
    // return true ? (
    <div
      className="app-workspace-shell"
      style={{
        paddingLeft: '280px', // Space for sidebar
        minHeight: '100vh',
        backgroundColor: 'var(--app-bg-color, #f8f9fa)',
        color: 'var(--app-foreground-color, #212529)',
      }}
    >
      <Navbar />
      {children}
    </div>
  ) : (
    <Navigate to="/login" />
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppSettingsProvider>
        <Router>
          <ToastContainer position="top-right" autoClose={3000} />
          <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <PrivateRoute>
                <Dashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/customers/statements/you-gave/:id"
            element={
              <PrivateRoute>
                <EditTransactionPopupPage category="GIVEN" partyType="Customer" />
              </PrivateRoute> 
            }
          />
          <Route
            path="/parties/customers/statements/you-received/:id"
            element={
              <PrivateRoute>
                <EditTransactionPopupPage category="RECEIVED" partyType="Customer" />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/supplier/statements/you-gave/:id"
            element={
              <PrivateRoute>
                <EditTransactionPopupPage category="GIVEN" partyType="Supplier" />
              </PrivateRoute>
            }
          />

          <Route
            path="/parties/supplier/statements/you-received/:id"
            element={
              <PrivateRoute>
                <EditTransactionPopupPage category="RECEIVED" partyType="Supplier" />
              </PrivateRoute>
            }
          />
              {/*<Route*/}
              {/*    path="/category"*/}
              {/*    element={*/}
              {/*        <PrivateRoute>*/}
              {/*            <Categories />*/}
              {/*        </PrivateRoute>*/}
              {/*    }*/}
              {/*/>*/}
          <Route
            path="/category/add/:pageName"
            element={
              <PrivateRoute>
                <AddCategory />
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/income/add"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredAnyPermissions={['income:create', 'income:update']}>
                  <AddIncomeEntry />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/cashbook/add"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredAnyPermissions={['cashbook:create', 'cashbook:update']}>
                  <AddCashbookEntry />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/purchase/add"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredAnyPermissions={['purchaseBill:add', 'purchaseBill:update']}>
                  <AddPurchase />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/expenses/add"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredAnyPermissions={['expense:create', 'expense:update']}>
                  <AddExpenseEntry />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/purchase"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredPermissions={['purchaseBill:all']}>
                  <Purchase />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/income"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredPermissions={['income:list']}>
                  <IncomeList />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/cashbook"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredPermissions={['cashbook:list']}>
                  <CashbookList />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/expenses"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredPermissions={['expense:list']}>
                  <ExpensesList />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/pos"
            element={
              <PrivateRoute>
                <POS />
              </PrivateRoute>
            }
          />
          <Route
            path="/staff/payment/add"
            element={
              <PrivateRoute>
                <AddPayments isOpen={false} staffId={0} onClose={function(): void {
                        throw new Error("Function not implemented.");
                    } } />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/customers"
            element={
              <PrivateRoute>
                <Customers />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/customers/profile/:id"
            element={
              <PrivateRoute>
                <CustomerProfile />
              </PrivateRoute>
            }
          />
          {/* Supplier profile alias (uses same component) */}
          <Route
            path="/parties/supplier/profile/:id"
            element={
              <PrivateRoute>
                <SupplierProfile/>
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/customers/statements/:id"
            element={
              <PrivateRoute>
                <CustomerStatements />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/customers/statement/:id"
            element={
              <PrivateRoute>
                <CustomerStatement />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/supplier/statement/:id"
            element={
              <PrivateRoute>
                <SupplierStatement />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/customers/statement/:id/edit"
            element={
              <PrivateRoute>
                <EditCustomerStatement />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/customers/add"
            element={
              <PrivateRoute>
                <AddCustomer />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/suppliers"
            element={
              <PrivateRoute>
                <Suppliers />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/suppliers/add"
            element={
              <PrivateRoute>
                <AddSupplier />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/cash-bank/cash"
            element={
              <PrivateRoute>
                <EditTransactionPopupPage category="GIVEN" partyType="Customer" />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/cash-bank/bank"
            element={
              <PrivateRoute>
                <EditTransactionPopupPage category="RECEIVED" partyType="Customer" />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/branch"
            element={
              <PrivateRoute>
                <Branch />
              </PrivateRoute>
            }
          />
          <Route
            path="/inventory/items"
            element={
              <PrivateRoute>
                <Products />
              </PrivateRoute>
            }
          />
          <Route
            path="/inventory/items/add"
            element={
              <PrivateRoute>
                <AddItem />
              </PrivateRoute>
            }
          />
          <Route
            path="/inventory/items/edit/:id"
            element={
              <PrivateRoute>
                <AddItem />
              </PrivateRoute>
            }
          />
          <Route
            path="/others/bills"
            element={
              <PrivateRoute>
                <Bills />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/customers/list-report-pdf"
            element={
              <PrivateRoute>
                <CustomerListReportPdf />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/suppliers/list-report-pdf"
            element={
              <PrivateRoute>
                <SupplierListReportPdf />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/customers/statements/report/:id/download"
            element={
              <PrivateRoute>
                <DownloadCustomerStatementReport />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/customers/statements/report/:id"
            element={
              <PrivateRoute>
                <CustomerStatementsReport />
              </PrivateRoute>
            }
          />
          <Route
            path="/parties/suppliers/statements/report/:id"
            element={
              <PrivateRoute>
                <SupplierStatementsReport />
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/sales"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredPermissions={['salesBill:all']}>
                  <Sales />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
         
          <Route
            path="/bills/sales/add"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredAnyPermissions={['salesBill:add', 'salesBill:update']}>
                  <AddSalesBill />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/purchase"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredPermissions={['purchaseBill:all']}>
                  <Purchase />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/bills/purchase/add"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredAnyPermissions={['purchaseBill:add', 'purchaseBill:update']}>
                  <AddPurchase />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/staff"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModules={['staffManagement', 'staffAttendance']}>
                  <StaffManagement />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/staff/add"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="staffManagement">
                  <AddStaff />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/staff/payment"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModules={['staffManagement', 'staffAttendance']}>
                  <StaffPayment />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/staff/payment/:id"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModules={['staffManagement', 'staffAttendance']}>
                  <StaffPayment />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/staff/profile/:id"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModules={['staffManagement', 'staffAttendance']}>
                  <StaffProfile />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/add-khatabook"
            element={
              <PrivateRoute>
                <AddKhataBook />
              </PrivateRoute>
            }
          />

              <Route
                  path="/add-organization"
                  element={
                      <PrivateRoute>
                          <AddOrganization />
                      </PrivateRoute>
                  }
              />
          <Route
            path="/service"
            element={
              <PrivateRoute>
                <Service />
              </PrivateRoute>
            }
          />
          <Route
            path="/add-service"
            element={
              <PrivateRoute>
                <AddService />
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/integrations"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="integrationSettings">
                  <IntegrationSettingsPage />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/api"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="integrationSettings">
                  <IntegrationSettingsPage />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/sms"
            element={
              <PrivateRoute>
                <SMS />
              </PrivateRoute>
            }
          />
          <Route
            path="/add-sms"
            element={
              <PrivateRoute>
                <AddSMS />
              </PrivateRoute>
            }
          />
          <Route
            path="/payment-gateway"
            element={
              <PrivateRoute>
                <PaymentGateway />
              </PrivateRoute>
            }
          />
          <Route
            path="/add-payment-gateway"
            element={
              <PrivateRoute>
                <AddPaymentGateway />
              </PrivateRoute>
            }
          />
          <Route
            path="/role"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModules={['roleAndPermissions']}>
                  <RoleManagement />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/add-role"
            element={
              <PrivateRoute>
                <AddRole />
              </PrivateRoute>
            }
          />
          <Route
            path="/permission"
            element={
              <PrivateRoute>
                <Permission />
              </PrivateRoute>
            }
          />
          <Route
            path="/bills-and-print-selling"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="billsAndPrintSettings">
                  <BillsAndPrintSelling />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/bills-print"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="billsAndPrintSettings">
                  <BillsAndPrintSelling />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route 
            path="/rental-items" 
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="rental">
                  <RentalItem />
                </ProtectedRoute>
              </PrivateRoute>
            } 
          />
          <Route 
            path="/rental-items/list-report-pdf" 
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="rental">
                  <RentalListReportPdf />
                </ProtectedRoute>
              </PrivateRoute>
            } 
          />
          <Route 
            path="/rental-items/statement/:id" 
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="rental">
                  <RentalStatement />
                </ProtectedRoute>
              </PrivateRoute>
            } 
          />
          <Route 
            path="/rental/statement/:id" 
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="rental">
                  <RentalStatement />
                </ProtectedRoute>
              </PrivateRoute>
            } 
          />
          <Route 
            path="/rental/add" 
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="rental">
                  <AddRentalItem />
                </ProtectedRoute>
              </PrivateRoute>
            } 
          />
          <Route 
            path="/organization"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="organization">
                  <OrganizationManagement />
                </ProtectedRoute>
              </PrivateRoute>
            } 
          />
              <Route
                  path="/user-management"
                  element={
                      <PrivateRoute>
                        <ProtectedRoute requiredModule="user">
                          <UserManagement />
                        </ProtectedRoute>
                      </PrivateRoute>
                  }
              />
          <Route 
            path="/add-user" 
            element={
              <PrivateRoute>
                <AddUser />
              </PrivateRoute>
            } 
          />
          <Route 
            path="/app-settings" 
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="appSettings">
                  <AppSetting />
                </ProtectedRoute>
              </PrivateRoute>
            } 
          />
          <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
          
          {/* Reports Routes — single persistent wrapper keeps Sidebar/Navbar mounted across report tab switches */}
          <Route
            path="/reports"
            element={<Navigate to="/reports/overview" replace />}
          />

          <Route
            path="/reports/*"
            element={
              <PrivateRoute>
                <ProtectedRoute
                  requiredAnyPermissions={[
                    'salesBill:all',
                    'purchaseBill:all',
                    'income:list',
                    'expense:list',
                    'cashbook:list',
                    'product:all',
                    'customer:list',
                    'supplier:list',
                    'loan:list',
                    'rental:list',
                    'rental:all',
                    'staffManagement:list',
                  ]}
                >
                  <ReportsPage />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          
          {/* System Routes */}
          <Route
            path="/system/multi-user"
            element={
              <PrivateRoute>
                <div>Multi User Login Page</div>
              </PrivateRoute>
            }
          />
          <Route
            path="/system/reminder"
            element={
              <PrivateRoute>
                <div>Reminder Page</div>
              </PrivateRoute>
            }
          />
          <Route
            path="/system/import"
            element={
              <PrivateRoute>
                <div>Import Data Page</div>
              </PrivateRoute>
            }
          />
          <Route
            path="/system/notis"
            element={
              <PrivateRoute>
                <div>Notifications Page</div>
              </PrivateRoute>
            }
          />
          
          {/* Settings Routes */}
          <Route
            path="/settings/backup"
            element={
              <PrivateRoute>
                <div>Backup Page</div>
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/recycle-bin"
            element={
              <PrivateRoute>
                <ProtectedRoute
                  requiredAnyPermissions={[
                    'recycleBin:view',
                    'ownKhataBook:view',
                    'ownKhataBook:all:member',
                    'ownKhataBook:delete',
                    'organization:list',
                    'organization:delete',
                    'user:list',
                    'user:delete',
                  ]}
                >
                  <RecycleBin />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/delete-khata"
            element={
              <PrivateRoute>
                <div>Delete Khata Page</div>
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/business"
            element={
              <PrivateRoute>
                <ProtectedRoute
                  requiredAnyPermissions={[
                    'ownKhataBook:all:member',
                    'ownKhataBook:view',
                    'ownKhataBook:onboarding',
                    'ownKhataBook:update',
                    'ownKhataBook:delete',
                  ]}
                >
                  <BusinessSetting/>
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/organization-subscription"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredRoleOrder={1}>
                  <OrganizationSubscriptionSetting />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/settings/dashboard"
            element={
              <PrivateRoute>
                <ProtectedRoute maxRoleOrder={2}>
                  <DashboardSetting/>
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          
          {/* Abouts Routes */}
          <Route
            path="/abouts/app-name"
            element={
              <PrivateRoute>
                <div>App Name Page</div>
              </PrivateRoute>
            }
          />
          <Route
            path="/abouts/backup-info"
            element={
              <PrivateRoute>
                <div>Backup Info Page</div>
              </PrivateRoute>
            }
          />
          <Route
            path="/abouts/privacy"
            element={
              <PrivateRoute>
                <div>Privacy Policy Page</div>
              </PrivateRoute>
            }
          />
          <Route
            path="/abouts/terms"
            element={
              <PrivateRoute>
                <div>Terms & Conditions Page</div>
              </PrivateRoute>
            }
          />
          <Route
            path="/abouts/version"
            element={
              <PrivateRoute>
                <div>Version Page</div>
              </PrivateRoute>
            }
          />
          
          {/* Others Routes */}
          <Route
            path="/others/note"
            element={
              <PrivateRoute>
                <div>Note Page</div>
              </PrivateRoute>
            }
          />
          <Route
            path="/others/loan"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="loan">
                  <LoanManagement />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/others/loan/add"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="loan">
                  <AddLoan />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/others/loan/:id"
            element={
              <PrivateRoute>
                <ProtectedRoute requiredModule="loan">
                  <LoanStatement />
                </ProtectedRoute>
              </PrivateRoute>
            }
          />
          {/* Supplier statements routes */}
          <Route
            path="/parties/supplier/statements/:id"
            element={
              <PrivateRoute>
                <SupplierStatements />
              </PrivateRoute>
            }
          />
          {/* Plural suppliers statements path for compatibility */}
          <Route
            path="/parties/suppliers/statements/:id"
            element={
              <PrivateRoute>
                <SupplierStatements />
              </PrivateRoute>
            }
          />
          {/* Backward-compatible route */}
          <Route path="/parties/suppliers/:id" element={<PrivateRoute><SupplierStatements /></PrivateRoute>} />
        </Routes>
      </Router>
      </AppSettingsProvider>
    </AuthProvider>
  );
};

export default App; 