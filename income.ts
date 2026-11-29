
import { supabase, logout } from "./src/supabaseClient";
import {
    showTransactions,
    showCategories,
    showAnnualBudget
} from "./src/db/Queries";

type Transaction = {
    id: number;
    t_type: string;
    t_date: string;
    title: string;
    categoryID: number | null;
    category: string;
    amount: number;
    currency: string;
    description: string;
};

async function renderIncomePage(): Promise<void> {

    const { data: { user }, error: authError } =
        await supabase.auth.getUser();

    if (authError || !user) {
        window.location.href = "index.html";
        return;
    }

    const userID = user.id;

    const [rows, categoryData, budgets] = await Promise.all([
        showTransactions(),
        showCategories(),
        showAnnualBudget()
    ]);

    if (!rows) {
        throw new Error("Could not load transactions.");
    }

    const categories = categoryData ?? [];

    const categoryNames = new Map(
        categories.map(row => [row.c_id, row.category])
    );

    function toTransaction(
        row: NonNullable<typeof rows>[number]
    ): Transaction {
        return {
            id: row.t_id,
            t_type: row.t_type ?? "",
            t_date: row.t_date ?? "",
            title: row.title ?? "",
            categoryID: row.c_id,
            category: row.c_id === null
                ? ""
                : categoryNames.get(row.c_id) ?? "",
            amount: row.amount ?? 0,
            currency: row.currency ?? "",
            description: row.short_description ?? ""
        };
    }

    const transactions = rows
        .filter(row => row.u_id === userID)
        .map(toTransaction);

    const annualBudget = budgets?.[0]?.annual_budget;

    const monthlyBudgetJPY =
        annualBudget == null ? null : annualBudget / 12;

    const yenPerDollar = 150;

    function getToday(): string {
        const today = new Date();
        const month = String(today.getMonth() + 1).padStart(2, "0");
        const day = String(today.getDate()).padStart(2, "0");

        return `${today.getFullYear()}-${month}-${day}`;
    }

    function formatAmount(amount: number, currency: string): string {
        const number = amount.toLocaleString("en-US", {
            maximumFractionDigits: currency === "JPY" ? 0 : 2
        });

        return `${number} ${currency}`;
    }

    let selectedMonth = getToday().slice(0, 7);
    let editingIncome: Transaction | null = null;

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

    const accountMenu = document.createElement("details");
    accountMenu.className = "account";

    const accountLabel = document.createElement("summary");
    accountLabel.textContent = "Account";

    const accountPanel = document.createElement("div");
    accountPanel.className = "account-panel";
    accountPanel.textContent = user.email || "Signed in";

    const logoutButton = document.createElement("button");
    logoutButton.textContent = "Logout";

    logoutButton.addEventListener("click", () => {
        logout();
    });

    accountPanel.append(logoutButton);
    accountMenu.append(accountLabel, accountPanel);

    navbar.append(homeLink, appTitle, accountMenu);
    header.append(navbar);

    // Month
    const main = document.createElement("main");
    main.className = "income-page";

    const monthControls = document.createElement("div");
    monthControls.className = "month-controls";

    const previousMonth = document.createElement("button");
    previousMonth.type = "button";
    previousMonth.textContent = "←";

    const monthLabel = document.createElement("strong");
    monthLabel.id = "selected-month";

    const nextMonth = document.createElement("button");
    nextMonth.type = "button";
    nextMonth.textContent = "→";

    monthControls.append(previousMonth, monthLabel, nextMonth);

    // Income and budget
    const overview = document.createElement("div");
    overview.className = "overview";

    const incomeSection = document.createElement("section");
    incomeSection.className = "income";

    const incomeTotal = document.createElement("h1");
    incomeTotal.id = "income-total";

    const chartArea = document.createElement("div");
    chartArea.id = "income-chart";

    incomeSection.append(incomeTotal, chartArea);

    const budgetSection = document.createElement("section");
    budgetSection.className = "monthly-budget-left";

    const budgetTitle = document.createElement("div");
    budgetTitle.textContent = "Monthly Budget Left";

    const budgetJPY = document.createElement("strong");
    budgetJPY.id = "budget-jpy";

    const budgetUSD = document.createElement("strong");
    budgetUSD.id = "budget-usd";

    budgetSection.append(budgetTitle, budgetJPY, budgetUSD);
    overview.append(incomeSection, budgetSection);

    // Filters and New button
    const recentSection = document.createElement("section");
    recentSection.className = "recent-transactions";

    const toolbar = document.createElement("div");
    toolbar.className = "transaction-toolbar expense-toolbar";

    const titleFilter = document.createElement("select");
    titleFilter.add(new Option("All titles", ""));
    titleFilter.disabled = true;

    const categoryFilter = document.createElement("select");
    categoryFilter.id = "category-filter";
    categoryFilter.add(new Option("All categories", ""));

    const sortSelect = document.createElement("select");
    sortSelect.disabled = true;

    const sortOptions = [
        "Sort by",
        "Newest first",
        "Oldest first",
        "Title A–Z",
        "Amount: low to high",
        "Amount: high to low"
    ];

    for (const option of sortOptions) {
        sortSelect.add(new Option(option, option));
    }

    const newButton = document.createElement("button");
    newButton.type = "button";
    newButton.id = "new-income";
    newButton.textContent = "New";

    toolbar.append(titleFilter, categoryFilter, sortSelect, newButton);

    // Table
    const table = document.createElement("table");
    table.className = "expense-table";

    const tableHead = document.createElement("thead");
    const headingRow = document.createElement("tr");

    for (const heading of [
        "Date", "Title", "Category", "Amount", "Details"
    ]) {
        const column = document.createElement("th");
        column.textContent = heading;
        headingRow.append(column);
    }

    const tableBody = document.createElement("tbody");

    tableHead.append(headingRow);
    table.append(tableHead, tableBody);

    recentSection.append(toolbar, table);
    main.append(monthControls, overview, recentSection);

    // Popup
    const popup = document.createElement("dialog");
    popup.className = "transaction-popup";

    const form = document.createElement("form");

    const popupTitle = document.createElement("h2");
    popupTitle.id = "income-popup-title";

    // Date
    const dateLabel = document.createElement("label");
    dateLabel.textContent = "Date";

    const dateInput = document.createElement("input");
    dateInput.name = "date";
    dateInput.type = "date";
    dateInput.required = true;

    dateLabel.append(dateInput);

    // Title
    const titleLabel = document.createElement("label");
    titleLabel.textContent = "Title";

    const titleInput = document.createElement("input");
    titleInput.name = "title";
    titleInput.type = "text";
    titleInput.placeholder = "e.g. November salary";
    titleInput.required = true;
    titleInput.setAttribute("list", "income-titles");

    titleLabel.append(titleInput);

    const titleList = document.createElement("datalist");
    titleList.id = "income-titles";

    // Category
    const categoryLabel = document.createElement("label");
    categoryLabel.textContent = "Category";

    const categorySelect = document.createElement("select");
    categorySelect.name = "category";
    categorySelect.required = true;

    const defaultOption = new Option(
        "Select category", "", true, true
    );

    defaultOption.disabled = true;
    categorySelect.add(defaultOption);

    // Load categories from backend
    for (const category of categories) {
        const name = category.category || String(category.c_id);
        const id = String(category.c_id);

        categoryFilter.add(new Option(name, id));
        categorySelect.add(new Option(name, id));
    }

    categoryLabel.append(categorySelect);

    // Amount
    const amountRow = document.createElement("div");
    amountRow.className = "popup-amount-row";

    const amountLabel = document.createElement("label");
    amountLabel.textContent = "Amount";

    const amountInput = document.createElement("input");
    amountInput.name = "amount";
    amountInput.type = "text";
    amountInput.inputMode = "numeric";
    amountInput.pattern = "0*[1-9][0-9]*";
    amountInput.required = true;

    amountLabel.append(amountInput);

    // Currency
    const currencyLabel = document.createElement("label");
    currencyLabel.textContent = "Currency";

    const currencySelect = document.createElement("select");
    currencySelect.name = "currency";

    currencySelect.add(new Option("JPY (¥)", "JPY"));
    currencySelect.add(new Option("USD ($)", "USD"));

    currencyLabel.append(currencySelect);
    amountRow.append(amountLabel, currencyLabel);

    const convertedAmount = document.createElement("output");
    convertedAmount.id = "converted-amount";

    // Description
    const descriptionLabel = document.createElement("label");
    descriptionLabel.textContent = "Description";

    const descriptionInput = document.createElement("textarea");
    descriptionInput.name = "description";
    descriptionInput.rows = 3;
    descriptionInput.placeholder = "Add a note (optional)";

    descriptionLabel.append(descriptionInput);

    // Popup buttons
    const popupActions = document.createElement("div");
    popupActions.className = "popup-actions";

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.textContent = "Cancel";

    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.textContent = "Add";

    popupActions.append(cancelButton, saveButton);

    form.append(
        popupTitle,
        dateLabel,
        titleLabel,
        titleList,
        categoryLabel,
        amountRow,
        convertedAmount,
        descriptionLabel,
        popupActions
    );

    popup.append(form);

    function updateConversion(): void {
        const amount = Number(amountInput.value);

        convertedAmount.textContent = "";

        if (!Number.isFinite(amount) || amount <= 0) {
            return;
        }

        if (currencySelect.value === "JPY") {
            convertedAmount.textContent =
                "≈ " + formatAmount(amount / yenPerDollar, "USD");
        } else {
            convertedAmount.textContent =
                "≈ " + formatAmount(amount * yenPerDollar, "JPY");
        }
    }

    // Open popup
    function openPopup(item: Transaction | null): void {

        if (categories.length === 0) {
            alert("No categories found in the database.");
            return;
        }

        editingIncome = item;
        form.reset();

        titleList.replaceChildren();

        const titles = new Set<string>();

        for (const transaction of transactions) {
            if (transaction.t_type === "income") {
                titles.add(transaction.title);
            }
        }

        for (const title of titles) {
            titleList.append(new Option(title, title));
        }

        if (item) {
            popupTitle.textContent = "Income Details";
            saveButton.textContent = "Save Changes";

            dateInput.value = item.t_date;
            titleInput.value = item.title;

            categorySelect.value = item.categoryID === null
                ? ""
                : String(item.categoryID);

            amountInput.value = String(item.amount);
            currencySelect.value = item.currency.trim().toUpperCase();
            descriptionInput.value = item.description;

        } else {
            popupTitle.textContent = "New Income";
            saveButton.textContent = "Add";

            const today = getToday();

            dateInput.value = today.startsWith(selectedMonth)
                ? today
                : `${selectedMonth}-01`;

            categorySelect.value = categoryFilter.value;
            currencySelect.value = "JPY";
        }

        updateConversion();
        popup.showModal();
    }

    // Render transactions
    function renderMonth(): void {
        const [year, month] = selectedMonth.split("-");

        monthLabel.textContent = `${month} / ${year}`;

        tableBody.replaceChildren();

        let totalIncomeJPY = 0;
        let totalExpenseJPY = 0;

        for (const item of transactions) {

            if (item.t_date.slice(0, 7) !== selectedMonth) {
                continue;
            }

            const currency = item.currency.trim().toUpperCase();

            let amountJPY = 0;

            if (currency === "JPY") {
                amountJPY = item.amount;
            }

            if (currency === "USD") {
                amountJPY = item.amount * yenPerDollar;
            }

            if (item.t_type === "expense") {
                totalExpenseJPY += amountJPY;
                continue;
            }

            if (item.t_type !== "income") {
                continue;
            }

            totalIncomeJPY += amountJPY;

            if (
                categoryFilter.value &&
                String(item.categoryID) !== categoryFilter.value
            ) {
                continue;
            }

            const row = document.createElement("tr");

            const dateCell = document.createElement("td");
            dateCell.textContent = item.t_date;

            const titleCell = document.createElement("td");
            titleCell.textContent = item.title;

            const categoryCell = document.createElement("td");
            categoryCell.textContent = item.category;

            const amountCell = document.createElement("td");
            amountCell.textContent = formatAmount(item.amount, currency);

            const detailsCell = document.createElement("td");

            const detailsButton = document.createElement("button");
            detailsButton.type = "button";
            detailsButton.className = "expense-details-button";
            detailsButton.textContent = "•••";

            detailsButton.addEventListener("click", () => {
                openPopup(item);
            });

            detailsCell.append(detailsButton);

            row.append(
                dateCell,
                titleCell,
                categoryCell,
                amountCell,
                detailsCell
            );

            tableBody.append(row);
        }

        if (tableBody.rows.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 5;
            cell.textContent = "No income transactions for this month.";

            row.append(cell);
            tableBody.append(row);
        }

        incomeTotal.textContent =
            `Income: ${formatAmount(totalIncomeJPY, "JPY")} / ` +
            formatAmount(totalIncomeJPY / yenPerDollar, "USD");

        if (monthlyBudgetJPY === null) {
            budgetJPY.textContent = "Budget not set";
            budgetUSD.textContent = "";
        } else {
            const remainingJPY = monthlyBudgetJPY - totalExpenseJPY;

            budgetJPY.textContent =
                formatAmount(remainingJPY, "JPY");

            budgetUSD.textContent =
                formatAmount(remainingJPY / yenPerDollar, "USD");
        }
    }

    // Change month
    function changeMonth(step: number): void {
        const [year, month] = selectedMonth.split("-").map(Number);

        const date = new Date(year, month - 1 + step, 1);
        const newMonth = String(date.getMonth() + 1).padStart(2, "0");

        selectedMonth = `${date.getFullYear()}-${newMonth}`;

        renderMonth();
    }

    previousMonth.addEventListener("click", () => changeMonth(-1));
    nextMonth.addEventListener("click", () => changeMonth(1));

    newButton.addEventListener("click", () => openPopup(null));

    cancelButton.addEventListener("click", () => {
        popup.close();
    });

    categoryFilter.addEventListener("change", renderMonth);
    currencySelect.addEventListener("change", updateConversion);
    amountInput.addEventListener("input", updateConversion);

    popup.addEventListener("cancel", event => {
        if (saveButton.disabled) {
            event.preventDefault();
        }
    });

    // Save income to backend
    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (saveButton.disabled) return;

        const title = titleInput.value.trim();
        const amount = Number(amountInput.value);

        if (!title) {
            alert("Enter a title.");
            return;
        }

        if (!Number.isSafeInteger(amount) || amount <= 0) {
            alert("Enter a positive whole number.");
            return;
        }

        if (!categorySelect.value) {
            alert("Please select a category.");
            return;
        }

        const category = Number(categorySelect.value);

        const fields = {
            t_date: dateInput.value,
            title: title,
            amount: amount,
            c_id: category,
            currency: currencySelect.value,
            short_description: descriptionInput.value.trim()
        };

        saveButton.disabled = true;
        cancelButton.disabled = true;

        try {

            // Update existing income
            if (editingIncome) {

                const { error } = await supabase
                    .from("transactions")
                    .update(fields)
                    .eq("t_id", editingIncome.id)
                    .eq("u_id", userID)
                    .eq("t_type", "income")
                    .select("t_id")
                    .single();

                if (error) {
                    throw error;
                }

            } else {

                // Insert new income
                const { error } = await supabase
                    .from("transactions")
                    .insert({
                        ...fields,
                        t_type: "income",
                        u_id: userID,
                        e_id: null,
                        f_id: null
                    });

                if (error) {
                    throw error;
                }
            }

            // Reload transactions from backend
            const updatedRows = await showTransactions();

            if (!updatedRows) {
                popup.close();
                alert("Income saved, but transactions could not be reloaded. Refresh the page.");
                return;
            }

            transactions.length = 0;

            for (const row of updatedRows) {
                if (row.u_id === userID) {
                    transactions.push(toTransaction(row));
                }
            }

            selectedMonth = dateInput.value.slice(0, 7);

            categoryFilter.value = "";

            renderMonth();
            popup.close();

        } catch (error) {

            console.error("Income save error:", error);

            if (
                error &&
                typeof error === "object" &&
                "message" in error
            ) {
                alert(String(error.message));
            } else {
                alert("Could not save income.");
            }

        } finally {
            saveButton.disabled = false;
            cancelButton.disabled = false;
        }
    });

    document.body.append(header, main, popup);

    renderMonth();
}

renderIncomePage().catch(error => {
    console.error(error);

    const message = document.createElement("p");

    message.textContent =
        error?.message || "Unable to load income.";

    document.body.replaceChildren(message);
});
