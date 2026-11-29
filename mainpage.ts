import { logout, supabase } from "./src/supabaseClient";
import { showTransactions, showCategories } from "./src/db/Queries";

type Transaction = {
    t_date: string;
    t_type: string;
    title: string;
    category: string;
    amount: number;
    currency: string;
    description: string;
};

async function renderMainPage(): Promise<void> {
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (!user && (!authError || authError.name === "AuthSessionMissingError")) {
        window.location.replace("./index.html");
        return;
    }

    if (authError) throw authError;
    if (!user) return;

    const yenPerDollar = 150;

    // Navigation
    const header = document.createElement("header");

    const navbar = document.createElement("nav");
    navbar.className = "topbar";

    const homeLink = document.createElement("a");
    homeLink.className = "brand";
    homeLink.href = "mainpage.html";
    homeLink.textContent = "Budgeting";

    const appTitle = document.createElement("span");
    appTitle.className = "app-title";

    const budgetingTab = document.createElement("span");
    budgetingTab.textContent = "Budgeting App";

    const splitTab = document.createElement("span");
    splitTab.textContent = "Split";

    appTitle.append(budgetingTab, splitTab);

    // Account dropdown
    const accountMenu = document.createElement("details");
    accountMenu.className = "account";

    const accountLabel = document.createElement("summary");
    accountLabel.textContent = "Account";

    const accountPanel = document.createElement("div");
    accountPanel.className = "account-panel";

    const accountEmail = document.createElement("div");
    accountEmail.textContent = user.email || "Signed in";

    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.textContent = "Logout";
    logoutButton.addEventListener("click", logout);

    accountPanel.append(accountEmail, logoutButton);
    accountMenu.append(accountLabel, accountPanel);
    navbar.append(homeLink, appTitle, accountMenu);
    header.append(navbar);

    // Monthly Budget
    const main = document.createElement("main");

    const overview = document.createElement("div");
    overview.className = "overview";

    const monthlyBudget = document.createElement("section");
    monthlyBudget.className = "monthly-budget";

    const monthlyTitle = document.createElement("h1");
    monthlyTitle.textContent = "Monthly Budget";

    const chartArea = document.createElement("div");
    chartArea.id = "budget-chart";

    monthlyBudget.append(monthlyTitle, chartArea);

    // Budget links
    const budgetLinks = document.createElement("nav");
    budgetLinks.className = "budget-links";

    const incomeLink = document.createElement("a");
    incomeLink.className = "budget-link";
    incomeLink.textContent = "Income";
    incomeLink.href = "incomepage.html";

    const expenseLink = document.createElement("a");
    expenseLink.className = "budget-link";
    expenseLink.textContent = "Expense";
    expenseLink.href = "expensepage.html";

    const budgetLink = document.createElement("a");
    budgetLink.className = "budget-link";
    budgetLink.textContent = "Budget";
    budgetLink.href = "budgetpage.html";

    budgetLinks.append(incomeLink, expenseLink, budgetLink);
    overview.append(monthlyBudget, budgetLinks);

    // Recent Transactions
    const recentSection = document.createElement("section");
    recentSection.className = "income-page recent-transactions";

    const transactionsTitle = document.createElement("h2");
    transactionsTitle.textContent = "Recent Transactions";

    const table = document.createElement("table");
    table.className = "expense-table";
    table.setAttribute("aria-label", "Recent Transactions");

    const tableHead = document.createElement("thead");
    const headingRow = document.createElement("tr");

    for (const heading of ["Date", "Title", "Category", "Amount", "Details"]) {
        const column = document.createElement("th");
        column.scope = "col";
        column.textContent = heading;
        headingRow.append(column);
    }

    tableHead.append(headingRow);

    const tableBody = document.createElement("tbody");
    table.append(tableHead, tableBody);
    recentSection.append(transactionsTitle, table);

    function showTableMessage(message: string): void {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 5;
        cell.textContent = message;
        row.append(cell);
        tableBody.replaceChildren(row);
    }

    // Details popup
    const popup = document.createElement("dialog");
    popup.className = "transaction-popup";
    popup.setAttribute("aria-labelledby", "details-title");

    const popupTitle = document.createElement("h2");
    popupTitle.id = "details-title";

    const detailList = document.createElement("div");

    const popupActions = document.createElement("div");
    popupActions.className = "popup-actions";

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "Close";
    closeButton.addEventListener("click", () => popup.close());

    popupActions.append(closeButton);
    popup.append(popupTitle, detailList, popupActions);

    function addDetail(label: string, value: string): void {
        const line = document.createElement("p");
        const name = document.createElement("strong");
        name.textContent = `${label}: `;
        line.append(name, value);
        detailList.append(line);
    }

    function formatAmount(amount: number, currency: string): string {
        const number = amount.toLocaleString("en-US", {
            maximumFractionDigits: currency === "JPY" ? 0 : 2
        });

        return `${number} ${currency}`;
    }

    function openDetails(transaction: Transaction): void {
        const currency = transaction.currency;

        popupTitle.textContent = transaction.t_type === "income"
            ? "Income Details"
            : "Expense Details";

        detailList.replaceChildren();

        addDetail("Date", transaction.t_date);
        addDetail("Title", transaction.title);
        addDetail("Category", transaction.category);
        addDetail("Amount", formatAmount(transaction.amount, currency));

        if (currency === "JPY") {
            addDetail("In USD", formatAmount(transaction.amount / yenPerDollar, "USD"));
        } else if (currency === "USD") {
            addDetail("In JPY", formatAmount(transaction.amount * yenPerDollar, "JPY"));
        }

        addDetail("Description", transaction.description);
        popup.showModal();
    }

    main.append(overview, recentSection);
    document.body.append(header, main, popup);
    showTableMessage("Loading transactions...");

    // Load the user's four most recent transactions from Supabase.
    try {
        const [rows, categories] = await Promise.all([
            showTransactions(),
            showCategories()
        ]);

        if (!rows) {
            showTableMessage("Could not load transactions. Refresh to try again.");
            return;
        }

        const categoryNames = new Map(
            (categories ?? []).map(category => [category.c_id, category.category])
        );

        const recentRows = rows
            .filter(row => row.u_id === user.id)
            .sort((a, b) =>
                (b.t_date ?? "").localeCompare(a.t_date ?? "") || b.t_id - a.t_id
            )
            .slice(0, 4);

        if (recentRows.length === 0) {
            showTableMessage("No transactions yet.");
            return;
        }

        tableBody.replaceChildren();

        for (const row of recentRows) {
            const transaction: Transaction = {
                t_date: row.t_date ?? "",
                t_type: row.t_type ?? "",
                title: row.title ?? "",
                category: row.c_id === null ? "" : categoryNames.get(row.c_id) ?? "",
                amount: row.amount ?? 0,
                currency: (row.currency ?? "").trim().toUpperCase(),
                description: row.short_description ?? ""
            };

            const tableRow = document.createElement("tr");

            for (const value of [
                transaction.t_date,
                transaction.title,
                transaction.category,
                formatAmount(transaction.amount, transaction.currency)
            ]) {
                const cell = document.createElement("td");
                cell.textContent = value;
                tableRow.append(cell);
            }

            const detailsCell = document.createElement("td");
            const detailsButton = document.createElement("button");
            detailsButton.type = "button";
            detailsButton.className = "expense-details-button";
            detailsButton.textContent = "•••";
            detailsButton.setAttribute("aria-label", `Details for ${transaction.title}`);
            detailsButton.addEventListener("click", () => openDetails(transaction));

            detailsCell.append(detailsButton);
            tableRow.append(detailsCell);
            tableBody.append(tableRow);
        }
    } catch (error) {
        console.error(error);
        showTableMessage("Could not load transactions. Refresh to try again.");
    }
}

renderMainPage().catch(error => {
    console.error(error);
    const message = document.createElement("p");
    message.textContent = "Could not check your login. Refresh to try again.";
    document.body.append(message);
});