let db;

// Abrir base de datos IndexedDB y crear object store si es necesario
const request = indexedDB.open("CRM_Database", 1);

request.onerror = function(event) {
    console.error("Error abriendo IndexedDB", event);
};

request.onsuccess = function(event) {
    db = event.target.result;
    fetchClients(); // Cargar clientes almacenados
};

request.onupgradeneeded = function(event) {
    db = event.target.result;

    if(!db.objectStoreNames.contains('clients')) {
        const objectStore = db.createObjectStore('clients', { 
            keyPath: 'id', 
            autoIncrement: true 
        });
        objectStore.createIndex('name', 'name', { unique: false });
        objectStore.createIndex('email', 'email', { unique: true });
        objectStore.createIndex('phone', 'phone', { unique: false });
    }
};

// --- VALIDACIONES ---
const form = document.getElementById('client-form');
const addBtn = document.getElementById('add-btn');
const inputs = form.querySelectorAll('input');

// Expresiones regulares para cada campo
const patterns = {
    name: /^[a-zA-Z\s]{3,50}$/, // Letras y espacios, mínimo 3 caracteres
    email: /^[^\s@]+@[^\s@]+.[^\s@]+$/, // Formato de email
    phone: /^\d{3}-\d{3}-\d{4}$/ // Formato 123-456-7890
};

// Valida cada campo individualmente
function validateField(input) {
    let esValidado;
    const pattern = patterns[input.name];

    if (pattern && !pattern.test(input.value.trim())) {
        input.classList.add('invalid');
        input.classList.remove('valid');
        esValidado = false;
    } else {
        input.classList.remove('invalid');
        input.classList.add('valid');
        esValidado = true;
    }
    return esValidado;
}

// Valida el formulario completo para habilitar o deshabilitar el botón
function validateForm() {
    const formatoValido = Array.from(inputs).every(input => validateField(input));
    addBtn.disabled = !formatoValido;
}

// Evento 'blur' en cada campo para validarlo
inputs.forEach(input => {
    input.addEventListener("blur", () => {
        validateField(input); // Valida este campo
        validateForm();       // Verifica si el formulario está completo y correcto
    });
});

// --- AGREGAR CLIENTE ---
// Escuchar el evento 'submit' del formulario
form.addEventListener('submit', (e) => {
    e.preventDefault(); // Evita recargar la página

    // 1. Capturar los valores del formulario
    const newClient = {
        name: form.name.value,
        email: form.email.value,
        phone: form.phone.value
    };

    // 2. Crear una transacción de escritura sobre el objectStore 'clients'
    const transaction = db.transaction(['clients'], 'readwrite');
    const objectStore = transaction.objectStore('clients');

    // 3. Agregar el nuevo cliente a la base de datos
    const addRequest = objectStore.add(newClient);

    // 4. Acción al completar la inserción
    addRequest.onsuccess = function() {
        console.log('Cliente agregado:', newClient);

        form.reset(); // Resetea el formulario
        addBtn.disabled = true; // Deshabilitar el botón hasta que se validen nuevos datos

        // Quitar clases válidas para empezar de cero visualmente
        inputs.forEach((input) => input.classList.remove('valid', 'invalid'));

        fetchClients(); // Actualiza la lista de clientes en pantalla
    };

    // 5. Manejo de errores durante la inserción (ej: email duplicado)
    addRequest.onerror = function(event) {
        console.error('Error al agregar cliente:', event.target.error);
        alert('Error al agregar cliente. Puede que el email ya exista.');
    };
});

// --- LISTADO DINÁMICO ---
function fetchClients() {
    const clientList = document.getElementById("client-list");
    clientList.innerHTML = "";

    const transaction = db.transaction(["clients"], "readonly");
    const objectStore = transaction.objectStore("clients");

    objectStore.openCursor().onsuccess = function(event) {
        const cursor = event.target.result;
        if (cursor) {
            const client = cursor.value;

            const li = document.createElement("li");
            li.innerHTML = `
                <strong>${client.name}</strong> - ${client.email} - ${client.phone}
                <button onclick="editClient(${client.id})">Editar</button>
                <button onclick="deleteClient(${client.id})">Eliminar</button>
            `;
            clientList.appendChild(li);

            cursor.continue();
        } else {
            if (!clientList.hasChildNodes()) {
                clientList.innerHTML = "<li>No hay clientes registrados</li>";
            }
        }
    };
}

// --- EDITAR CLIENTE ---
function updateClient(id) {
    const updatedClient = {
        id: id,
        name: form.name.value,
        email: form.email.value,
        phone: form.phone.value
    };
    
    const transaction = db.transaction(['clients'], 'readwrite');
    const objectStore = transaction.objectStore('clients');
    const updateRequest = objectStore.put(updatedClient);
    
    updateRequest.onsuccess = function() {
        console.log('Cliente actualizado:', updatedClient);
        
        // Resetear el formulario y el botón
        form.reset();
        addBtn.textContent = 'Agregar Cliente';
        addBtn.onclick = null;
        addBtn.disabled = true;
        inputs.forEach(input => input.classList.remove('valid', 'invalid'));
        
        fetchClients();
    };
    
    updateRequest.onerror = function(event) {
        console.error('Error al actualizar:', event.target.error);
        alert('Error al actualizar el cliente.');
    };
}

window.editClient = function(id) {
    const transaction = db.transaction(['clients'], 'readonly');
    const objectStore = transaction.objectStore('clients');
    const getRequest = objectStore.get(id);
    
    getRequest.onsuccess = function() {
        const client = getRequest.result;
        
        // Rellenar el formulario con los datos actuales
        document.getElementById('name').value = client.name;
        document.getElementById('email').value = client.email;
        document.getElementById('phone').value = client.phone;
        
        // Validar los campos para habilitar el botón
        inputs.forEach(input => validateField(input));
        validateForm();
        
        // Cambiar el comportamiento del botón para actualizar en vez de agregar
        addBtn.textContent = 'Actualizar Cliente';
        addBtn.onclick = function(e) {
            e.preventDefault();
            updateClient(id);
        };
    };
};

// --- ELIMINAR CLIENTE ---
window.deleteClient = function(id) {
    if (!confirm('¿Estás seguro de eliminar este cliente?')) {
        return;
    }
    
    const transaction = db.transaction(['clients'], 'readwrite');
    const objectStore = transaction.objectStore('clients');
    const deleteRequest = objectStore.delete(id);
    
    deleteRequest.onsuccess = function() {
        console.log('Cliente eliminado con ID:', id);
        fetchClients();
    };
    
    deleteRequest.onerror = function(event) {
        console.error('Error al eliminar:', event.target.error);
        alert('Error al eliminar el cliente.');
    };
};

