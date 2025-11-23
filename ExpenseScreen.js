// *** ExpenseScreen.js *** //

// IMPORTS
import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Button,
  FlatList,
  TouchableOpacity,
  StyleSheet,   // Allows us to create styles within the component
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

export default function ExpenseScreen() {
  const db = useSQLiteContext();
  const [expenses, setExpenses] = useState([]); // an array of expense objects
  const [amount, setAmount] = useState('');     // string input for amount
  const [category, setCategory] = useState(''); // string input for category
  const [note, setNote] = useState('');         // string input for note
  const [filter, setFilter] = useState('all');  // expense filter state

  // Editing state
    const [editModalVisible, setEditModalVisible] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [editAmount, setEditAmount] = useState('');
    const [editCategory, setEditCategory] = useState('');
    const [editNote, setEditNote] = useState('');

  // Format date time
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
  };
  
  // Calls a SELECT query to load all expenses from the database
  const loadExpenses = async () => {        //Update to add filter to swap DESC/ASC
    const rows = await db.getAllAsync(
      'SELECT * FROM expenses ORDER BY id DESC;'
    );
    setExpenses(rows);
  };

  // Validate user input and insert a new expense into the database
  const addExpense = async () => {
    const amountNumber = parseFloat(amount);    // Convert string to numeric value

    if (isNaN(amountNumber) || amountNumber <= 0) {
      // Basic validation: ignore invalid or non-positive amounts
      return;
    }

    // Remove leading and trailing spaces from category and note
    const trimmedCategory = category.trim();
    const trimmedNote = note.trim();

    if (!trimmedCategory) {
      // Category is required
      return;
    }

    // Call an INSERT query to add the new expense
    await db.runAsync(
      'INSERT INTO expenses (amount, category, note, date) VALUES (?, ?, ?, datetime("now", "localtime"));',
      [amountNumber, trimmedCategory, trimmedNote || null]
    );

    // Clear input fields after adding
    setAmount('');
    setCategory('');
    setNote('');

    // Call another function to reload the expenses list
    await loadExpensesForRange(filter);
    await loadTotal(filter);
  };

    // Call a DELETE query to remove an expense by its ID
  const deleteExpense = async (id) => {
    await db.runAsync('DELETE FROM expenses WHERE id = ?;', [id]);

    await loadExpensesForRange(filter);
  };

  const updateExpense = async () => {
    const newAmount = parseFloat(editAmount);

    if (isNaN(newAmount) || newAmount <= 0) return;
    if (!editCategory.trim()) return;

    await db.runAsync(
        `UPDATE expenses
        SET amount = ?, category = ?, note = ?
        WHERE id = ?;`,
        [newAmount, editCategory.trim(), editNote.trim() || null, editingItem.id]
  );

  setEditModalVisible(false);
  setEditingItem(null);

  await loadExpensesForRange(filter);
};

  // Renders a single expense item in the FlatList
  const renderExpense = ({ item }) => (
    <TouchableOpacity style={styles.expenseRow} onPress={() => openEditModal(item)}>
        <View style={{ flex: 1 }}>
        <Text style={styles.expenseAmount}>
            ${Number(item.amount).toFixed(2)}
        </Text>

        <Text style={styles.expenseCategory}>{item.category}</Text>

        {item.note ? (
            <Text style={styles.expenseNote}>{item.note}</Text>
        ) : null}

        {item.date ? (
            <Text style={styles.expenseDate}>{formatDate(item.date)}</Text>
        ) : null}
        </View>

        <TouchableOpacity onPress={() => deleteExpense(item.id)}>
        <Text style={styles.delete}>✕</Text>
        </TouchableOpacity>
    </TouchableOpacity>
  );

  // function to filter by week or month
  const loadExpensesForRange = async (range) => {
    let query = '';

    if (range === 'month') {
        query = `
        SELECT * FROM expenses
        WHERE strftime('%Y-%m', date) = strftime('%Y-%m', 'now')
        ORDER BY id DESC;
        `;
    } else if (range === 'week') {
        query = `
        SELECT * FROM expenses
        WHERE strftime('%W', date) = strftime('%W', 'now')
            AND strftime('%Y', date) = strftime('%Y', 'now')
        ORDER BY id DESC;
        `;
    } else {
        query = 'SELECT * FROM expenses ORDER BY id DESC;';
  }

  const rows = await db.getAllAsync(query);

  setExpenses(rows);
};

  // function to show total spending in the current view
  const overallTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalsByCategory = expenses.reduce((acc, item) => {
    if (!acc[item.category]) acc[item.category] = 0;
    acc[item.category] += item.amount;
    return acc;
  }, {});

  const openEditModal = (item) => {
    setEditingItem(item);
    setEditAmount(String(item.amount));
    setEditCategory(item.category);
    setEditNote(item.note || '');
    setEditModalVisible(true);
  };

  useEffect(() => {
    async function setup() {
      await db.execAsync("DROP TABLE IF EXISTS expenses;");

      await db.execAsync(`
        CREATE TABLE expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            amount REAL NOT NULL,
            category TEXT NOT NULL,
            note TEXT,
            date TEXT DEFAULT (datetime('now', 'localtime'))
        );
      `);

      await loadExpensesForRange(filter);
    }

    setup();
  }, []);
  
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.heading}>Student Expense Tracker</Text>

      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Amount (e.g. 12.50)"
          placeholderTextColor="#9ca3af"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />
        <TextInput
          style={styles.input}
          placeholder="Category (Food, Books, Rent...)"
          placeholderTextColor="#9ca3af"
          value={category}
          onChangeText={setCategory}
        />
        <TextInput
          style={styles.input}
          placeholder="Note (optional)"
          placeholderTextColor="#9ca3af"
          value={note}
          onChangeText={setNote}
        />
        <Button title="Add Expense" onPress={addExpense} />
      </View>

      <View style={styles.filterRow}>
        <TouchableOpacity
            style={[styles.filterButton, filter === 'all' && styles.filterActive]}
            onPress={() => {
            setFilter('all');
            loadExpensesForRange('all');
            }}
        >
            <Text style={styles.filterText}>All</Text>
        </TouchableOpacity>

        <TouchableOpacity
            style={[styles.filterButton, filter === 'week' && styles.filterActive]}
            onPress={() => {
            setFilter('week');
            loadExpensesForRange('week');
            }}
        >
            <Text style={styles.filterText}>Week</Text>
        </TouchableOpacity>

        <TouchableOpacity
            style={[styles.filterButton, filter === 'month' && styles.filterActive]}
            onPress={() => {
            setFilter('month');
            loadExpensesForRange('month');
            }}
        >
            <Text style={styles.filterText}>Month</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={expenses}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderExpense}
        ListEmptyComponent={
          <Text style={styles.empty}>No expenses yet.</Text>
        }
      />

      <View style={styles.totalsContainer}>
        <Text style={styles.totalsHeading}>
            Total Spending ({filter === "all" ? "All" : filter === "week" ? "This Week" : "This Month"}):
        </Text>

        <Text style={styles.totalsAmount}>
            ${overallTotal.toFixed(2)}
        </Text>

        <Text style={styles.totalsHeading}>By Category:</Text>

        {Object.entries(totalsByCategory).map(([category, amount]) => (
            <Text key={category} style={styles.categoryTotal}>
            • {category}: ${amount.toFixed(2)}
            </Text>
        ))}
      </View>

    {editModalVisible && (
        <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>

            <Text style={styles.modalTitle}>Edit Expense</Text>

            <TextInput
                style={styles.input}
                placeholder="Amount"
                placeholderTextColor="#9ca3af"
                keyboardType="numeric"
                value={editAmount}
                onChangeText={setEditAmount}
            />

            <TextInput
                style={styles.input}
                placeholder="Category"
                placeholderTextColor="#9ca3af"
                value={editCategory}
                onChangeText={setEditCategory}
            />

            <TextInput
                style={styles.input}
                placeholder="Note (optional)"
                placeholderTextColor="#9ca3af"
                value={editNote}
                onChangeText={setEditNote}
            />

            <View style={styles.modalButtons}>
                <TouchableOpacity style={styles.saveBtn} onPress={updateExpense}>
                <Text style={styles.saveBtnText}>Save</Text>
                </TouchableOpacity>

                <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setEditModalVisible(false)}
                >
                <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
            </View>

            </View>
        </View>
    )}

      <Text style={styles.footer}>
        Enter your expenses and they’ll be saved locally with SQLite.
      </Text>
    </SafeAreaView>
  );

}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#111827' },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 16,
  },
  form: {
    marginBottom: 16,
    gap: 8,
  },
  input: {
    padding: 10,
    backgroundColor: '#1f2937',
    color: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#374151',
  },
  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f2937',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  expenseAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fbbf24',
  },
  expenseCategory: {
    fontSize: 14,
    color: '#e5e7eb',
  },
  expenseNote: {
    fontSize: 12,
    color: '#9ca3af',
  },
  delete: {
    color: '#f87171',
    fontSize: 20,
    marginLeft: 12,
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    backgroundColor: '#1f2937',
    padding: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#374151',
    },
    filterButton: {
    flex: 1,
    paddingVertical: 10,
    marginHorizontal: 4,
    backgroundColor: '#111827',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1f2937',
    opacity: 0.8,
    },

    filterActive: {
    backgroundColor: '#fbbf24',
    borderColor: '#fbbf24',
    opacity: 1,
    },

    filterText: {
    color: '#e5e7eb',
    fontWeight: '600',
    fontSize: 14,
    },

    filterTextActive: {
    color: '#111827',
    fontWeight: '700',
  },
  empty: {
    color: '#9ca3af',
    marginTop: 24,
    textAlign: 'center',
  },
  expenseDate: {
    fontSize: 11,
    color: '#6b7280',  // subtle gray
    marginTop: 2,
  },
  totalsContainer: {
    marginTop: 16,
    padding: 14,
    backgroundColor: '#1f2937',     // slate-800
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#374151',         // subtle border
  },

  totalsHeading: {
    color: '#e5e7eb',                // gray-200
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
  },

  totalsAmount: {
    color: '#fbbf24',                // amber-400
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
  },

  categoryTotal: {
    color: '#9ca3af',                // gray-400
    fontSize: 14,
    paddingVertical: 2,
    marginLeft: 4,
  },
  modalOverlay: {
  position: 'absolute',
  top: 0, left: 0, right: 0, bottom: 0,
  backgroundColor: 'rgba(0,0,0,0.6)',
  justifyContent: 'center',
  alignItems: 'center',
},

modalCard: {
  width: '85%',
  backgroundColor: '#1f2937',
  padding: 16,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: '#374151',
},

modalTitle: {
  color: '#fff',
  fontSize: 18,
  fontWeight: '700',
  marginBottom: 12,
},

modalButtons: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  marginTop: 16,
},

saveBtn: {
  flex: 1,
  backgroundColor: '#22c55e',
  paddingVertical: 10,
  borderRadius: 8,
  alignItems: 'center',
  marginRight: 6,
},

saveBtnText: {
  color: '#fff',
  fontSize: 16,
  fontWeight: '600',
},

cancelBtn: {
  flex: 1,
  backgroundColor: '#ef4444',
  paddingVertical: 10,
  borderRadius: 8,
  alignItems: 'center',
  marginLeft: 6,
},

cancelBtnText: {
  color: '#fff',
  fontSize: 16,
  fontWeight: '600',
},
  footer: {
    textAlign: 'center',
    color: '#6b7280',
    marginTop: 12,
    fontSize: 12,
  },
});