class AddGenerationNumberToTickets < ActiveRecord::Migration[8.0]
  def change
    add_column :tickets, :generation_number, :integer, default: 0, null: false
  end
end
