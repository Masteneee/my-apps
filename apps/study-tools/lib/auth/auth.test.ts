import { describe, expect, it } from "vitest";
import { pickAuthMode } from "./index";
import { createMemoryStorage, createMockAuthService, hashPassword, MOCK_STORAGE_KEY } from "./mock";
import { credentialsErrorField, validateCredentials } from "./validation";

describe("validateCredentials", () => {
  it("accepts a normal email and password", () => {
    expect(validateCredentials(" a@b.ca ", "secret1")).toBeNull();
  });
  it("refuses a broken email or a short password, in French", () => {
    expect(validateCredentials("a@b", "secret1")).toMatch(/courriel/);
    expect(validateCredentials("a@b.ca", "123")).toMatch(/6 caractères/);
  });
});

describe("pickAuthMode", () => {
  it("needs both keys for Supabase", () => {
    expect(pickAuthMode("https://x.supabase.co", "key")).toBe("supabase");
    expect(pickAuthMode("https://x.supabase.co", " ")).toBe("mock");
    expect(pickAuthMode(undefined, "key")).toBe("mock");
  });
});

describe("mock auth", () => {
  it("signs up, signs out and signs back in", async () => {
    const auth = createMockAuthService(createMemoryStorage());
    const { user } = await auth.signUp("Me@Test.ca", "secret1");
    expect(user?.email).toBe("me@test.ca");
    await auth.signOut();
    expect(await auth.getCurrentUser()).toBeNull();
    await auth.signIn("me@test.ca", "secret1");
    expect((await auth.getCurrentUser())?.email).toBe("me@test.ca");
  });

  it("deletes the account: signed out, and the login can't be used again", async () => {
    const auth = createMockAuthService(createMemoryStorage());
    await auth.signUp("me@test.ca", "secret1");
    await auth.deleteAccount();
    expect(await auth.getCurrentUser()).toBeNull();
    await expect(auth.signIn("me@test.ca", "secret1")).rejects.toThrow("Courriel ou mot de passe incorrect.");
    // Signed out, there's nothing to delete.
    await expect(auth.deleteAccount()).rejects.toThrow("Connecte-toi");
  });

  it("gives the same message for a wrong password and an unknown email", async () => {
    const auth = createMockAuthService(createMemoryStorage());
    await auth.signUp("me@test.ca", "secret1");
    await expect(auth.signIn("me@test.ca", "wrong!!")).rejects.toThrow("Courriel ou mot de passe incorrect.");
    await expect(auth.signIn("nobody@test.ca", "secret1")).rejects.toThrow("Courriel ou mot de passe incorrect.");
  });

  it("never stores the password itself (security)", async () => {
    const storage = createMemoryStorage();
    await createMockAuthService(storage).signUp("me@test.ca", "my-secret-pass");
    const saved = storage.getItem(MOCK_STORAGE_KEY) ?? "";
    expect(saved).not.toContain("my-secret-pass");
    expect(saved).toContain("passwordHash");
  });

  it("hashes with the salt, so the same password gives different hashes", async () => {
    expect(await hashPassword("a", "pw")).not.toBe(await hashPassword("b", "pw"));
    expect(await hashPassword("a", "pw")).toHaveLength(64);
  });

  it("refuses a second account with the same email", async () => {
    const auth = createMockAuthService(createMemoryStorage());
    await auth.signUp("me@test.ca", "secret1");
    await expect(auth.signUp("ME@test.ca", "secret2")).rejects.toThrow(/existe déjà/);
  });
});

describe("credentialsErrorField (accessibility pass 2)", () => {
  it("points each check's sentence at its field", () => {
    expect(credentialsErrorField(validateCredentials("pas-un-courriel", "secret123")!)).toBe("email");
    expect(credentialsErrorField(validateCredentials("a@b.ca", "123")!)).toBe("password");
  });
  it("leaves errors about both fields, or neither, unmarked", () => {
    expect(credentialsErrorField("Courriel ou mot de passe incorrect.")).toBeNull();
    expect(credentialsErrorField("Failed to fetch")).toBeNull();
  });
});
